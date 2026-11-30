import { addDays, makeDate, parseDate, validAmount } from '../helpers.js';

// MODEL: Represents ONE payment schedule (not an already-recorded transaction).
export class RecurringTransactionModel {
    // Check the payment details and remember its repeat schedule.
    constructor(details) {
        if (details.type !== 'income' && details.type !== 'expense') {
            throw new Error('Choose income or expense.');
        }

        if (!details.name || !details.name.trim()) {
            throw new Error('A recurring item needs a name.');
        }

        const validFrequencies = ['monthly', 'biweekly', 'days'];

        if (!validFrequencies.includes(details.frequency)) {
            throw new Error('Unknown frequency.');
        }

        validAmount(details.amount);
        parseDate(details.startDate);

        this.id = details.id || crypto.randomUUID();
        this.type = details.type;
        this.name = details.name.trim();
        this.amount = details.amount;
        this.categoryId = details.categoryId || '';
        this.frequency = details.frequency;
        this.startDate = details.startDate;
        this.active = details.active !== false;
        this.days = details.days || [];

        if (this.frequency === 'days') {
            if (this.days.length === 0) {
                throw new Error('Choose days from 1 to 31.');
            }

            for (const day of this.days) {
                if (!Number.isInteger(day) || day < 1 || day > 31) {
                    throw new Error('Choose days from 1 to 31.');
                }
            }

            // Remove repeated days, then sort them.
            this.days = [...new Set(this.days)];
            this.days.sort((a, b) => a - b);

            // Feb 28, 29, 30 and 31 can become the same payment date.
            const februaryDays = new Set();

            for (const day of this.days) {
                februaryDays.add(Math.min(day, 28));
            }

            if (februaryDays.size !== this.days.length) {
                throw new Error('Selected days overlap in February. Use at most one day from 28 through 31.');
            }
        }

        // Remember the next date so the same payment is not recorded twice.
        this.nextDate = details.nextDate || this.firstDate();
        parseDate(this.nextDate);
    }

    // Find the first date this item should happen.
    firstDate() {
        if (this.frequency !== 'days') {
            return this.startDate;
        }

        return this.nextAfter(addDays(this.startDate, -1));
    }

    // Find the next payment date after the date given.
    nextAfter(text) {
        if (this.frequency === 'biweekly') {
            return addDays(text, 14);
        }

        const date = parseDate(text);
        const year = date.getUTCFullYear();
        const month = date.getUTCMonth() + 1;

        if (this.frequency === 'monthly') {
            const originalDate = parseDate(this.startDate);
            const originalDay = originalDate.getUTCDate();

            return makeDate(year, month + 1, originalDay);
        }

        // A repeating rule can also run on chosen days (for example 1 and 15).
        for (const day of this.days) {
            const candidate = makeDate(year, month, day);

            if (candidate > text) {
                return candidate;
            }
        }

        return makeDate(year, month + 1, this.days[0]);
    }

    // Convert the repeat schedule into an estimated monthly amount.
    monthlyValue() {
        if (this.frequency === 'biweekly') {
            return Math.round(this.amount * 26 / 12);
        }

        if (this.frequency === 'days') {
            return this.amount * this.days.length;
        }

        return this.amount;
    }
}
