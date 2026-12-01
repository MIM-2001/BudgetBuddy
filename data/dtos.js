

//objects with just Variables for going into storage
//also these are retrieved from storage

export class TransactionDTO {
    constructor(transaction) {
        this.id = transaction.id;
        this.type = transaction.type;
        this.name = transaction.name;
        this.amount = transaction.amount;
        this.date = transaction.date;
        this.categoryId = transaction.categoryId;
        this.recurringId = transaction.recurringId;
    }
}

export class BudgetDTO {
    constructor(budget) {
        this.id = budget.id;
        this.name = budget.name;
        this.amount = budget.amount;
        this.flexible = budget.flexible;
        this.createdAt = budget.createdAt;
        this.percentage = budget.percentage;
    }
}

export class RecurringTransactionDTO {
    constructor(rule) {
        this.id = rule.id;
        this.type = rule.type;
        this.name = rule.name;
        this.amount = rule.amount;
        this.categoryId = rule.categoryId;
        this.frequency = rule.frequency;
        this.startDate = rule.startDate;
        this.active = rule.active;
        this.days = [...rule.days];
        this.nextDate = rule.nextDate;
        
    }
}


export class ChallengeDTO {
    constructor(challenge) {
        this.id = challenge.id;
        this.budgetName = challenge.budgetName;
        this.limit = challenge.limit;
        this.startDate = challenge.startDate;
        this.endDate = challenge.endDate;
        this.status = challenge.status;
    }
}

export class ProfileDTO {
    constructor(profile) {
        this.name = profile.name;
        this.photo = profile.photo;
        this.setupComplete = profile.setupComplete;
        this.lastBudgetIncome = profile.lastBudgetIncome;
    }
}
