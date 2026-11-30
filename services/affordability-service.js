import { validAmount } from '../helpers.js';

// AFFORDABILITY SERVICE: reserves unpaid bills plus the existing 10% buffer.
const BUFFER_PERCENT = 0.10;
const TIGHT_PERCENT = 0.80;

// Checks whether a purchase fits the user's current allowance.
export class AffordabilityService {
    // Keep the Services that know spending and upcoming bills.
    constructor(spendingService, recurringService) {
        this.spendingService = spendingService;
        this.recurringService = recurringService;
    }

    // Set aside unpaid bills and a 10% buffer before spending.
    async getSafeToSpend(date) {
        const summary = await this.spendingService.summary(date);
        const bills = await this.recurringService.unpaidTotal(date);
        // Keep 10% of income aside as a safety buffer.
        const buffer = Math.round(summary.income * BUFFER_PERCENT);
        const safe = Math.max(0, summary.left - bills - buffer);

        return {
            income: summary.income,
            left: summary.left,
            bills: bills,
            buffer: buffer,
            safe: safe
        };
    }

    // Return yes, no, or tight based on the price and budgets.
    async evaluatePurchase(price, categoryId, date) {
        validAmount(price);

        const numbers = await this.getSafeToSpend(date);
        // This is how much extra money the user would need.
        const shortfall = Math.max(0, price - numbers.safe);

        const result = {
            price: price,
            numbers: numbers,
            remaining: numbers.safe - price,
            shortfall: shortfall,
            weeklySaving4: Math.ceil(shortfall / 4),
            answer: 'yes',
            reason: 'Fits within the checked allowances.'
        };

        if (price > numbers.safe) {
            result.answer = 'no';
            result.reason = 'Above the overall allowance.';
            return result;
        }

        if (price >= numbers.safe * TIGHT_PERCENT) {
            result.answer = 'tight';
            result.reason = 'Uses at least 80% of the allowance.';

            if (categoryId) {
                result.categoryRemaining = await this.spendingService.budgetRemaining(categoryId, date);
            }

            return result;
        }

        if (categoryId) {
            result.categoryRemaining = await this.spendingService.budgetRemaining(categoryId, date);

            if (price > result.categoryRemaining) {
                result.answer = 'tight';
                result.reason = 'Above the remaining category budget.';
            }
        }

        return result;
    }
}
