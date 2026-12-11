import { addDays, daysBetween, daysInMonth } from '../helpers.js';
import { ChallengeModel } from '../models/challenge-model.js';

// CHALLENGE SERVICE: Creates suggestions and saves accepted/denied responses.
// Uses ChallengeDAO for answers, 
// BudgetService for limits and TransactionService for spending.
export class ChallengeService {
    constructor(challengeDAO, budgetService, transactionService) {
        this.challengeDAO = challengeDAO;
        this.budgetService = budgetService;
        this.transactionService = transactionService;
    }

    // History starts at the earliest budget's createdAt, or today if there are none.
    async historyStart(date) {
        const budgets = await this.budgetService.getBudgets();
        if (budgets.length === 0) {
            return date;
        }
        let earliest = budgets[0].createdAt;
        for (const budget of budgets) {
            if (budget.createdAt < earliest) {
                earliest = budget.createdAt;
            }
        }
        return earliest;
    }
    //Recommend lower limits for 
    // marked categories at least 28 days old
    //  whose projected spending is below their limit 
    // and that haven't been challenged before
    async suggest(date) {
        const ideas = [];
        const daysTracked = daysBetween(await this.historyStart(date), date);
        if (daysTracked < 28) return ideas;

        const responses = (await this.challengeDAO.getChallenges()).map(d => ({ key: d.id, ...d }));
        const firstDay = addDays(date, -27);

        for (const budget of await this.budgetService.getBudgets()) {
            if (!budget.flexible || daysBetween(budget.createdAt, date) < 28) {
                continue;
            }

            const spent = await this.transactionService.spentBetween(budget.id, firstDay, date);
            const recommended = Math.round(spent / 28 * daysInMonth(date));
            const key = budget.id + ':' + date.slice(0, 7) + ':' +
                budget.amount + ':' + recommended;
            const alreadyAnswered = responses.some(response => response.key === key);

            if (spent > 0 && recommended < budget.amount && !alreadyAnswered) {
                ideas.push(new ChallengeModel({
                    key: key,
                    categoryId: budget.id,
                    current: budget.amount,
                    recommended: recommended,
                    spent: spent
                }));
            }
        }
        return ideas;
    }
    // days left before recommendations start,
    //  and each recommendation with its category name.
    async getChallenges(date) {
        const daysRemaining = Math.max(0, 28 - daysBetween(await this.historyStart(date), date));
        const ideas = [];
        for (const idea of await this.suggest(date)) {
            const budget = await this.budgetService.getBudget(idea.categoryId);
            ideas.push({ ...idea, categoryName: budget.name });
        }
        return { daysRemaining, ideas };
    }

    	// Save the answer. 
        // Accept also changes the category's 
        // limit to the recommended amount.
    async respond(idea, accept, date) {
        const dto = await this.budgetService.getBudget(idea.categoryId);

        if (accept) {
            await this.budgetService.changeAmount(idea.categoryId, idea.recommended);
        }

        // Save the answer as "accepted" or "denied".
        let status = 'denied';
        if (accept) {
            status = 'accepted';
        }

        await this.challengeDAO.addChallenge({
            id: idea.key,
            budgetName: dto.name,
            limit: idea.recommended,
            startDate: date,
            endDate: date,
            status: status
        });
    }
}
