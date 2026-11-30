import { parseDate } from '../helpers.js';
import { TransactionModel } from '../models/transaction-model.js';

// TRANSACTION SERVICE: Owns the use cases for recorded income/expenses.
// Builds a TransactionModel to validate input, then hands it to TransactionDAO.
export class TransactionService {
    constructor(transactionDAO, budgetDAO) {
        this.transactionDAO = transactionDAO;
        this.budgetDAO = budgetDAO;
    }

    // Returns the saved TransactionModel, or false if that id was already recorded.
    async addTransaction(item, date) {
        const transaction = this.toModel(item);
        parseDate(date);

        // Do not count purchases that have not actually happened yet.
        if (transaction.date > date) {
            throw new Error('Actual transactions cannot be in the future. Use a recurring rule.');
        }

        // Throws if the category does not exist.
        if (transaction.type === 'expense') {
            await this.budgetDAO.getBudget(transaction.categoryId);
        }

        // Don't record the same scheduled payment more than once.
        const existing = await this.transactionDAO.getTransactions();
        if (existing.some(previous => previous.id === transaction.id)) {
            return false;
        }

        await this.transactionDAO.addTransaction(transaction);
        return transaction;
    }

    async deleteTransaction(id) {
        await this.transactionDAO.deleteTransaction(id);
    }

    async getTransactions() {
        const budgetNames = new Map();
        for (const budget of await this.budgetDAO.getBudgets()) {
            budgetNames.set(budget.id, budget.name);
        }

        const transactions = [];
        for (const transaction of await this.transactionDAO.getTransactions()) {
            transactions.push({
                id: transaction.id,
                date: transaction.date,
                name: transaction.name,
                amount: transaction.amount,
                type: transaction.type,
                recurring: Boolean(transaction.recurringId),
                recurringId: transaction.recurringId || '',
                categoryName: budgetNames.get(transaction.categoryId) || ''
            });
        }
        transactions.reverse();
        transactions.sort((a, b) => b.date.localeCompare(a.date));
        return transactions;
    }

    // Add up expenses in a date range, optionally for one category.
    async spentBetween(categoryId, from, through) {
        let total = 0;

        for (const transaction of await this.transactionDAO.getTransactions()) {
            if (transaction.type !== 'expense') {
                continue;
            }

            if (transaction.date < from || transaction.date > through) {
                continue;
            }

            if (categoryId && transaction.categoryId !== categoryId) {
                continue;
            }

            total = total + transaction.amount;
        }

        return total;
    }

    // Spending from the first day of the month up to this date ('' = all categories).
    async monthlySpent(categoryId, date) {
        const firstDay = date.slice(0, 7) + '-01';
        return await this.spentBetween(categoryId, firstDay, date);
    }

    toModel(dto) {
        return new TransactionModel(dto);
    }
}
