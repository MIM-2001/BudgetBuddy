import { BudgetModel } from '../models/budget-model.js';

// BUDGET SERVICE: Adds/edits budgets and prepares their spending summaries.
export class BudgetService {
    constructor(budgetDAO, transactionService, recurringService) {
        this.budgetDAO = budgetDAO;
        this.transactionService = transactionService;
        this.recurringService = recurringService;
    }

    async getBudgets(date) {
        const budgets = [];
        for (const budget of await this.budgetDAO.getBudgets()) {
            budgets.push({
                id: budget.id,
                name: budget.name,
                amount: budget.amount,
                flexible: budget.flexible,
                spent: await this.transactionService.monthlySpent(budget.id, date)
            });
        }
        return budgets;
    }

    async saveBudget(item, date) {
        if (item.id) {
            const budget = this.toModel(await this.budgetDAO.getBudget(item.id));
            budget.setBudget(item.amount);
            budget.flexible = Boolean(item.flexible);
            await this.budgetDAO.editBudget(budget);
            return;
        }

        const budget = new BudgetModel(item.name, item.amount, item.flexible, date);
        for (const existing of await this.budgetDAO.getBudgets()) {
            if (existing.name.toLowerCase() === budget.name.toLowerCase()) {
                throw new Error('That category name already exists.');
            }
        }
        await this.budgetDAO.addBudget(budget);
    }

    // Used by SetupService to initialize Needs, Wants, and Savings (50/30/20).
    async createStarterBudgets(date) {
        const existing = await this.budgetDAO.getBudgets();
        if (existing.length > 0) {
            return;
        }

        const income = await this.recurringService.monthlyIncome(date);
        const needs = Math.round(income * 0.50);
        const wants = Math.round(income * 0.30);
        const savings = income - needs - wants;

        await this.budgetDAO.addBudget(new BudgetModel('Needs', needs, false, date));
        await this.budgetDAO.addBudget(new BudgetModel('Wants', wants, true, date));
        await this.budgetDAO.addBudget(new BudgetModel('Savings', savings, false, date));
    }

    toModel(dto) {
        return new BudgetModel(dto.name, dto.amount, dto.flexible, dto.createdAt, dto.id);
    }
}
