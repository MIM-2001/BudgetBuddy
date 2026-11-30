// SPENDING SERVICE: calculates spent amounts and budget balances.
export class SpendingService {
    constructor(budgetDAO, transactionService, recurringService) {
        this.budgetDAO = budgetDAO;
        this.transactionService = transactionService;
        this.recurringService = recurringService;
    }

    // Return this month's income, spending, and money left.
    async summary(date) {
        const income = await this.recurringService.monthlyIncome(date);
        const spent = await this.transactionService.monthlySpent('', date);
        const left = income - spent;

        return {
            income: income,
            spent: spent,
            left: left
        };
    }

    // Subtract category spending from its budget limit.
    async budgetRemaining(categoryId, date) {
        const budget = await this.budgetDAO.getBudget(categoryId);
        const spent = await this.transactionService.monthlySpent(categoryId, date);

        return budget.amount - spent;
    }
}
