import { validAmount } from '../helpers.js';
import { BudgetModel } from '../models/budget-model.js';

// BUDGET SERVICE: Owns percentage plans, dollar conversions and limit updates.
export class BudgetService {
    constructor(budgetDAO, transactionService, recurringService, profileDAO) {
        this.budgetDAO = budgetDAO;
        this.transactionService = transactionService;
        this.recurringService = recurringService;
        this.profileDAO = profileDAO;
    }

    async getBudgets(date) {
        const budgets = [];
        for (const budget of await this.budgetDAO.getBudgets()) {
            budgets.push({
                id: budget.id, name: budget.name, amount: budget.amount,
                percentage: budget.percentage, flexible: budget.flexible,
                spent: await this.transactionService.monthlySpent(budget.id, date)
            });
        }
        return budgets;
    }

    async getPlan(date) {
        const income = await this.recurringService.monthlyRecurringIncome(date);
        const budgets = await this.getBudgets(date);
        for (const budget of budgets) {
            // Old saved categories get a preview; saving the plan stores it.
            if (!this.hasPercentage(budget) && income > 0) {
                budget.percentage = budget.amount / income * 100;
            }
        }
        return { income, budgets };
    }

    hasPercentage(budget) {
        return Number.isFinite(budget.percentage);
    }

    readPercentage(value) {
        const text = String(value).trim();
        if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) > 100) {
            throw new Error('Enter a percentage from 0 to 100, with up to two decimals.');
        }
        return Number(text);
    }

    convertBudget(item, income) {
        if (item.source === 'amount') {
            validAmount(item.amount, true);
            if (income <= 0) {
                throw new Error('Add recurring income before converting dollars to a percentage.');
            }
            if (item.amount > income) {
                throw new Error('A category limit cannot exceed recurring monthly income.');
            }
            return { amount: item.amount, percentage: item.amount / income * 100 };
        }
        if (item.source === 'percentage') {
            const percentage = this.readPercentage(item.percentage);
            return { amount: Math.round(income * percentage / 100), percentage };
        }
        throw new Error('Choose a dollar amount or percentage.');
    }

    async previewBudget(item, date) {
        const income = await this.recurringService.monthlyRecurringIncome(date);
        return this.convertBudget(item, income);
    }

    // Check the whole plan before writing. Only edited rows change on a manual save.
    async previewPlan(items, date, recalculate = false) {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('Add at least one budget category.');
        }
        const income = await this.recurringService.monthlyRecurringIncome(date);
        const existing = await this.budgetDAO.getBudgets();
        const rows = [];
        const ids = new Set();
        const names = new Set();
        let totalPercentage = 0;

        for (const item of items) {
            let old = null;
            if (item.id) {
                old = existing.find(budget => budget.id === item.id);
                if (!old || ids.has(item.id)) {
                    throw new Error('Invalid or repeated budget category.');
                }
                ids.add(item.id);
            }
            let name = String(item.name || '').trim();
            let createdAt = date;
            let id;
            if (old) {
                name = old.name;
                createdAt = old.createdAt;
                id = old.id;
            }
            if (names.has(name.toLowerCase())) {
                throw new Error('That category name already exists.');
            }
            names.add(name.toLowerCase());

            let values;
            let rawAmount = null;
            if (recalculate && old && this.hasPercentage(old)) {
                values = { amount: 0, percentage: old.percentage };
                rawAmount = income * old.percentage / 100;
            } else if (item.source === 'keep' && old) {
                values = { amount: old.amount, percentage: old.percentage };
                if (!this.hasPercentage(old)) {
                    values = this.convertBudget({ source: 'amount', amount: old.amount }, income);
                }
            } else {
                values = this.convertBudget(item, income);
                if (item.source === 'percentage') {
                    rawAmount = income * values.percentage / 100;
                }
            }

            const budget = new BudgetModel(name, values.amount, item.flexible, createdAt, id, values.percentage);
            totalPercentage += budget.percentage;
            rows.push({ budget, rawAmount });
        }
        for (const budget of existing) {
            if (!ids.has(budget.id)) {
                throw new Error('Keep all existing categories in the plan.');
            }
        }
        // Allow tiny floating-point differences from dollar-derived percentages.
        if (totalPercentage > 100 + 0.00000001) {
            throw new Error('Category percentages cannot exceed 100% in total. Adjust another category.');
        }

        // Share rounding cents among calculated rows; exact dollar edits stay fixed.
        const calculated = rows.filter(row => row.rawAmount !== null);
        let rawTotal = 0;
        let allocated = 0;
        for (const row of calculated) {
            rawTotal += row.rawAmount;
            row.budget.setBudget(Math.floor(row.rawAmount));
            row.remainder = row.rawAmount - row.budget.amount;
            allocated += row.budget.amount;
        }
        let extraCents = Math.round(rawTotal) - allocated;
        const roundingOrder = calculated.slice().sort((a, b) => b.remainder - a.remainder);
        for (const row of roundingOrder) {
            if (extraCents > 0) {
                row.budget.setBudget(row.budget.amount + 1);
                extraCents--;
            }
        }
        let totalAmount = 0;
        for (const row of rows) totalAmount += row.budget.amount;
        if (totalAmount > income) {
            throw new Error('Budget limits exceed recurring monthly income. Adjust another category.');
        }
        return { income, budgets: rows.map(row => row.budget), unallocated: income - totalAmount };
    }

    async savePlan(items, date, recalculate = false) {
        const plan = await this.previewPlan(items, date, recalculate);
        const existing = await this.budgetDAO.getBudgets();
        for (const budget of plan.budgets) {
            if (existing.some(old => old.id === budget.id)) {
                await this.budgetDAO.editBudget(budget);
            } else {
                await this.budgetDAO.addBudget(budget);
            }
        }
        let profile = await this.profileDAO.getProfile();
        if (!profile) profile = { name: '', photo: '', setupComplete: false };
        await this.profileDAO.saveProfile({ ...profile, lastBudgetIncome: plan.income });
        return plan;
    }

    async deleteBudget(id) {
        await this.budgetDAO.getBudget(id);
        const rules = await this.recurringService.getRules();
        if (rules.some(rule => rule.active && rule.type === 'expense' && rule.categoryId === id)) {
            throw new Error('Stop recurring expenses assigned to this category before deleting it.');
        }
        await this.budgetDAO.deleteBudget(id);
    }

    // Retain the existing single-budget API, with the same dollar-to-percent rule.
    async saveBudget(item, date) {
        const items = [];
        for (const budget of await this.budgetDAO.getBudgets()) {
            if (budget.id !== item.id) items.push({ ...budget, source: 'keep' });
            else items.push({ ...item, source: 'amount' });
        }
        if (!item.id) items.push({ ...item, source: 'amount' });
        else if (!items.some(budget => budget.id === item.id)) throw new Error('Budget category not found.');
        return this.savePlan(items, date);
    }

    // Setup still uses the default Needs/Wants/Savings split.
    async createStarterBudgets(date) {
        if ((await this.budgetDAO.getBudgets()).length > 0) return;
        await this.savePlan([
            { name: 'Needs', percentage: 50, flexible: false, source: 'percentage' },
            { name: 'Wants', percentage: 30, flexible: true, source: 'percentage' },
            { name: 'Savings', percentage: 20, flexible: false, source: 'percentage' }
        ], date);
    }

    async updateForIncome(date) {
        const profile = await this.profileDAO.getProfile();
        if (!profile || !profile.setupComplete) return false;
        const budgets = await this.budgetDAO.getBudgets();
        if (budgets.length === 0 || budgets.some(budget => !this.hasPercentage(budget))) return false;
        const income = await this.recurringService.monthlyRecurringIncome(date);
        if (income === profile.lastBudgetIncome) return false;
        await this.savePlan(budgets, date, true);
        return true;
    }

    toModel(dto) {
        return new BudgetModel(dto.name, dto.amount, dto.flexible, dto.createdAt, dto.id, dto.percentage);
    }
}
