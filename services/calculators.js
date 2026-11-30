// CALCULATORS: small business-logic classes, not Models or DAOs.
export class MonthlyIncomeCalculator {
    // Remember the account and its recurring income rules.
    constructor(account, calendar) {
        this.account = account;
        this.calendar = calendar;
    }

    // Get estimated income for the given month.
    calculate(date) {
        return this.account.monthlyIncome(this.calendar, date);
    }
}

// Totals the recorded expenses for a month.
export class MonthlyExpenseCalculator {
    // Remember the account with its transactions.
    constructor(account) {
        this.account = account;
    }

    // Add up spending for this month.
    calculate(date) {
        return this.account.monthlySpent(date);
    }

    // Add up spending for just one budget category.
    forBudget(categoryId, date) {
        return this.account.monthlySpent(date, categoryId);
    }
}
