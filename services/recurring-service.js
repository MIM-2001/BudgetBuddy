import { monthEnd, parseDate, validAmount } from '../helpers.js';
import { RecurringTransactionModel } from '../models/recurring-transaction-model.js';

// RECURRING SERVICE: Business use cases for repeating income and expenses.
// RecurringTransactionModel calculates dates; this Service saves via the DAOs.
export class RecurringService {
    constructor(recurringDAO, transactionService, budgetDAO) {
        this.recurringDAO = recurringDAO;
        this.transactionService = transactionService;
        this.budgetDAO = budgetDAO;
    }

    // Load every saved rule as a RecurringTransactionModel.
    async getRules() {
        const dtos = await this.recurringDAO.getRecurringTransactions();
        return dtos.map(dto => this.toModel(dto));
    }

    async getRecurringItems() {
        const rules = await this.getRules();
        return rules.map(rule => ({
            id: rule.id,
            name: rule.name,
            type: rule.type,
            amount: rule.amount,
            frequency: rule.frequency,
            days: rule.days.slice(),
            nextDate: rule.nextDate,
            active: rule.active
        }));
    }

    async add(item, date) {
        // Throws if the category does not exist.
        if (item.type === 'expense') {
            await this.budgetDAO.getBudget(item.categoryId);
        }
        await this.recurringDAO.addRecurringTransaction(new RecurringTransactionModel(item));
        const recorded = await this.recordDue(date);
        return { repeating: true, recorded };
    }

    // Record any scheduled payments that are now due.
    async recordDue(date) {
        parseDate(date);
        let count = 0;

        for (const rule of await this.getRules()) {
            if (!rule.active) {
                continue;
            }

            const startingNext = rule.nextDate;

            // Catch up on payments that were due while the app was closed.
            while (rule.nextDate <= date) {
                const details = {
                    id: rule.id + ':' + rule.nextDate,
                    type: rule.type,
                    name: rule.name,
                    amount: rule.amount,
                    date: rule.nextDate,
                    categoryId: rule.categoryId,
                    recurringId: rule.id
                };

                const transaction = await this.transactionService.addTransaction(details, date);

                if (transaction) {
                    count = count + 1;
                }

                // Move to the next payment date after recording this one.
                rule.nextDate = rule.nextAfter(rule.nextDate);
            }

            if (rule.nextDate !== startingNext) {
                await this.recurringDAO.editRecurringTransaction(rule);
            }
        }

        return count;
    }

    // Find bills still expected before this month ends.
    async upcomingBills(date) {
        const bills = [];
        const lastDay = monthEnd(date);

        for (const rule of await this.getRules()) {
            if (!rule.active || rule.type !== 'expense') {
                continue;
            }

            let next = rule.nextDate;

            while (next <= lastDay) {
                if (next > date) {
                    bills.push({ name: rule.name, date: next, amount: rule.amount });
                }
                next = rule.nextAfter(next);
            }
        }

        return bills;
    }

    async unpaidTotal(date) {
        let total = 0;
        for (const bill of await this.upcomingBills(date)) {
            total += bill.amount;
        }
        return total;
    }

    // Turn off future payments for this rule.
    async stop(id) {
        const rule = this.toModel(await this.recurringDAO.getRecurringTransaction(id));
        rule.active = false;
        await this.recurringDAO.editRecurringTransaction(rule);
    }

    // Update the amount for future occurrences.
    async changeAmount(id, amount) {
        const rule = this.toModel(await this.recurringDAO.getRecurringTransaction(id));
        validAmount(amount);
        rule.amount = amount;
        await this.recurringDAO.editRecurringTransaction(rule);
    }

    // Budgets use only repeating income whose start date has arrived.
    async monthlyRecurringIncome(date) {
        parseDate(date);
        let total = 0;
        for (const rule of await this.getRules()) {
            if (rule.active && rule.type === 'income' && rule.startDate <= date) {
                total += rule.monthlyValue();
            }
        }
        return total;
    }

    // Estimate this month's income using repeating and one-time income.
    async monthlyIncome(date) {
        let total = await this.monthlyRecurringIncome(date);
        const currentMonth = date.slice(0, 7);
        const rules = await this.getRules();

        // Add one-time income and recorded payments from stopped rules.
        for (const transaction of await this.transactionService.getTransactions()) {
            if (transaction.type !== 'income') {
                continue;
            }

            if (transaction.date.slice(0, 7) !== currentMonth) {
                continue;
            }

            const matchingRule = rules.find(rule => rule.id === transaction.recurringId);

            // Active recurring payments were already counted in the estimate.
            if (!matchingRule || !matchingRule.active) {
                total = total + transaction.amount;
            }
        }

        return total;
    }

    toModel(dto) {
        return new RecurringTransactionModel(dto);
    }
}
