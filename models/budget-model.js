import { parseDate } from '../helpers.js';

// MODEL: Represents ONE budget/category.
export class BudgetModel {
    // Set up one budget category with its monthly amount.
    constructor(name, amount, flexible, createdAt, id = crypto.randomUUID(), percentage = null) {
        if (!name || !name.trim()) {
            throw new Error('A category needs a name.');
        }

        parseDate(createdAt);

        this.id = id;
        this.name = name.trim();
        this.setBudget(amount);
        this.flexible = Boolean(flexible);
        this.createdAt = createdAt;
        this.percentage = percentage;
    }

    // Change the limit after checking that the amount is valid.
    setBudget(amount) 
    {
        // A calculated limit can combine several income sources.
        if (!Number.isSafeInteger(amount) || amount < 0) {
            throw new Error('Enter a nonnegative budget amount in whole cents.');
        }
        this.amount = amount;
    }
}
