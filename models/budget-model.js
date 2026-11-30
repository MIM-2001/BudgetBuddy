import { parseDate, validAmount } from '../helpers.js';

// MODEL: Represents ONE budget/category.
export class BudgetModel {
    // Set up one budget category with its monthly amount.
    constructor(name, amount, flexible, createdAt, id = crypto.randomUUID()) {
        if (!name || !name.trim()) {
            throw new Error('A category needs a name.');
        }

        validAmount(amount, true);
        parseDate(createdAt);

        this.id = id;
        this.name = name.trim();
        this.amount = amount;
        this.flexible = Boolean(flexible);
        this.createdAt = createdAt;
    }

    // Change the limit after checking that the amount is valid.
    setBudget(amount) {
        validAmount(amount, true);
        this.amount = amount;
    }
}
