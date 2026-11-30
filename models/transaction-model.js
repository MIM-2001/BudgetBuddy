import { parseDate, validAmount } from '../helpers.js';

// MODEL: Represents ONE recorded expense or income.
export class TransactionModel {
    // Check the entered values, then keep them in one transaction object.
    constructor(details) {
        if (details.type !== 'income' && details.type !== 'expense') {
            throw new Error('Choose income or expense.');
        }

        if (!details.name || !details.name.trim()) {
            throw new Error('A transaction needs a name.');
        }

        validAmount(details.amount);
        parseDate(details.date);

        this.id = details.id || crypto.randomUUID();
        this.type = details.type;
        this.name = details.name.trim();
        this.amount = details.amount;
        this.date = details.date;
        this.categoryId = details.categoryId || '';
        this.recurringId = details.recurringId || '';
    }
}
