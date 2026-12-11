import { BudgetModel } from '../models/budget-model.js';

// BUDGET SERVICE: Owns percentage plans, dollar conversions and limit updates.
// Monthly recurring income is passed in by the services that coordinate
// (SpendingService, SetupService), so this Service only needs the budget data.
export class BudgetService {
    constructor(budgetDAO) {
        this.budgetDAO = budgetDAO;
    }

    // Every saved budget category as a BudgetModel.
    async getBudgets() {
        const budgets = [];
        for (const dto of await this.budgetDAO.getBudgets()) {
            budgets.push(this.toModel(dto));
        }
        return budgets;
    }

    // One budget category by id. Throws if it does not exist.
    async getBudget(id) {
        return this.toModel(await this.budgetDAO.getBudget(id));
    }

    // Change one category's monthly limit (used by accepted challenges).
    async changeAmount(id, amount) {
        const budget = await this.getBudget(id);
        budget.setBudget(amount);
        await this.budgetDAO.editBudget(budget);
        return budget;
    }

    async getPlan(income) {
        const budgets = await this.getBudgets();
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

    // Work out a category's dollar amount and percentage from whichever one was typed.
    // Used for the live preview (through SpendingService) and when saving a plan.
    convertBudget(item, income) {
        if (item.source === 'amount') {
            if (!Number.isSafeInteger(item.amount) || item.amount < 0) {
                throw new Error('Enter a budget amount of zero or more.');
            }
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

    // Check the whole plan before writing. Only edited rows change on a manual save.
    async previewPlan(items, date, income, recalculate = false) {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('Add at least one budget category.');
        }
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
            // Work out this category's limit one of three ways:
            // 1. recalculate: recurring income changed, so 
            // rebuild the limit 
            // 2. not edited - keep its saved limit and percentage.
            // 3. convert the dollars or percentage to each other for what
            // the student typed.
            // rawAmount is the exact, unrounded 
            // limit from percentages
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
        if (totalPercentage > 100 + 0.00000001)
        {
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

    // Save the whole plan in one go. previewPlan already made sure every existing
    // category is in it, so the plan is the complete new list of budgets.
    async savePlan(items, date, income, recalculate = false) {
        const plan = await this.previewPlan(items, date, income, recalculate);
        await this.budgetDAO.saveBudgets(plan.budgets);
        return plan;
    }

    // Delete one budget category. Throws if it does not exist.
    async deleteBudget(id) {
        await this.budgetDAO.getBudget(id);
        await this.budgetDAO.deleteBudget(id);
    }

    // Setup still uses the default Needs/Wants/Savings split.
    async createStarterBudgets(date, income) {
        if ((await this.budgetDAO.getBudgets()).length > 0) return;
        await this.savePlan([
            { name: 'Needs', percentage: 50, flexible: false, source: 'percentage' },
            { name: 'Wants', percentage: 30, flexible: true, source: 'percentage' },
            { name: 'Savings', percentage: 20, flexible: false, source: 'percentage' }
        ], date, income);
    }

    // Recalculate percentage-based limits for a new recurring income.
    // SetupService decides when (only when income has changed).
    // Returns false if there are no percentage budgets to recalculate.
    async updateForIncome(date, income) {
        const budgets = await this.budgetDAO.getBudgets();
        if (budgets.length === 0 || budgets.some(budget => !this.hasPercentage(budget))) return false;
        await this.savePlan(budgets, date, income, true);
        return true;
    }

    toModel(dto) {
        return new BudgetModel(dto.name, dto.amount, dto.flexible, dto.createdAt, dto.id, dto.percentage);
    }
}
