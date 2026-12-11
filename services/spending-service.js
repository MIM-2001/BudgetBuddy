// Keep 10% of income aside as a safety buffer.
const BUFFER_PERCENT = 0.1;
// A purchase that uses 80% or more of what's safe to spend is "tight".
const TIGHT_PERCENT = 0.8;

// Coordinates the Budget, Transaction and Recurring services to 
// combine their data.
// It doesn't repeat anything those services already do.
export class SpendingService {
  constructor(budgetService, transactionService, recurringService, profileService) {
    this.budgetService = budgetService;
    this.transactionService = transactionService;
    this.recurringService = recurringService;
    // Only used for the income the budgets were last calculated from.
    this.profileService = profileService;
  }

  // ---------- REFRESH ----------

  // Bring recurring payments and budgets up to date before a page shows them.
  // Used by the Overview, Budgets, Transactions, Recurring and Challenges pages.
  async refresh(today) {
    await this.recordDuePayments(today);
    await this.updateBudgets(today);
  }

  // Record a transaction for every recurring payment that is due.
  async recordDuePayments(today) {
    //for every recurring transaction return it if
    for (const Recurring of await this.recurringService.getDueRecurringTransactions(
      today,
    )) {
      let next = Recurring.nextDate;
      // Catch up on payments due
      while (next <= today) {
        await this.transactionService.addTransaction(
          Recurring.type,
          Recurring.name,
          Recurring.categoryId,
          Recurring.amount,
          next,
          today,
          Recurring.id,
        );

        // set to next payment date
        next = await this.recurringService.advanceNextDate(Recurring.id);
      }
    }
  }

  // Recalculate the budgets when recurring income has changed since they were
  // last calculated (runs in refresh and after recurring income changes).
  // Only when it changed: recalculating every time would undo accepted challenges.
  async updateBudgets(date) {
    const income = await this.recurringService.monthlyRecurringIncome(date);
    if (income === await this.profileService.getLastBudgetIncome()) {
      return;
    }
    if (await this.budgetService.updateForIncome(date, income)) {
      await this.profileService.setLastBudgetIncome(income);
    }
  }

  // ---------- PAGES ----------

  // Everything the Transactions page shows: the transactions and the category names.
  async getTransactionsPage(date) {
    await this.refresh(date);
    return {
      transactions: await this.transactionService.getTransactions(),
      budgets: await this.budgetService.getBudgets(),
    };
  }

  // Everything the Recurring Items page shows: the recurring items and the category names.
  async getRecurringPage(date) {
    await this.refresh(date);
    return {
      recurring: await this.recurringService.getRecurringTransactions(),
      budgets: await this.budgetService.getBudgets(),
    };
  }

  // Moved from BudgetService.getPlan: income and budgets (with spent) for the Budgets page.
  async getBudgetPlan(date) {
    await this.refresh(date);
    const income = await this.recurringService.monthlyRecurringIncome(date);
    const plan = await this.budgetService.getPlan(income);
    await this.addSpent(plan.budgets, date);
    return plan;
  }

  // Add what was spent this month to each budget (Budgets page and Overview).
  async addSpent(budgets, date) 
  {
    for (const budget of budgets)
    {
      budget.spent = await this.transactionService.monthlySpent
      (
        budget.id,
        date,
      );
    }
  }
  
  // Convert a typed dollar 
  // amount or percentage using current recurring income.
  async previewBudget(item, date) 
  {
    const income = await this.recurringService.monthlyRecurringIncome(date);
    return this.budgetService.convertBudget(item, income);
  }

  // Returns the saved plan with spent amounts, so the Budgets page can
  // redraw from it without loading the plan a second time.
  async saveBudgetPlan(items, date) {
    const income = await this.recurringService.monthlyRecurringIncome(date);
    const plan = await this.budgetService.savePlan(items, date, income);
    await this.addSpent(plan.budgets, date);
    return plan;
  }

  // A category can't be deleted while an active recurring expense still uses it.
  async deleteBudget(id) {
    for (const item of await this.recurringService.getRecurringTransactions()) {
      if (item.active && item.type === 'expense' && item.categoryId === id) {
        throw new Error('Stop recurring expenses assigned to this category before deleting it.');
      }
    }
    await this.budgetService.deleteBudget(id);
  }

  // How much is left in one budget category this month.
  async budgetRemaining(categoryId, today) {
    const budget = await this.budgetService.getBudget(categoryId);
    const spent = await this.transactionService.monthlySpent(categoryId, today);

    return budget.amount - spent;
  }

  // ---------- SAFE TO SPEND ----------

  // Money left this month after setting aside unpaid bills and a 10% buffer.
  async getSafeToSpend(today) {
    const summary = await this.transactionService.summary(today);
    const bills = await this.recurringService.unpaidTotalBills(today);
    const buffer = Math.round(summary.income * BUFFER_PERCENT);
    const safe = Math.max(0, summary.left - bills - buffer);

    return {
      income: summary.income,
      spent: summary.spent,
      left: summary.left,
      bills: bills,
      buffer: buffer,
      safe: safe,
    };
  }

  // Everything the Overview page shows.
  async getDashboard(today) {
    await this.refresh(today);
    const numbers = await this.getSafeToSpend(today);
    // Budgets with what was spent this month, for the Overview table.
    const budgets = await this.budgetService.getBudgets();
    await this.addSpent(budgets, today);

    // Add up every budget's limit to see if more is planned than comes in.
    let allocated = 0;
    for (const budget of budgets) {
      allocated = allocated + budget.amount;
    }

    return {
      income: numbers.income,
      spent: numbers.spent,
      bills: numbers.bills,
      buffer: numbers.buffer,
      safe: numbers.safe,
      budgets: budgets,
      overAllocated: allocated > numbers.income,
    };
  }

  // ---------- PURCHASE CHECK ----------

  // Answer yes, no, or tight for a purchase. Nothing is saved.
  async evaluatePurchase(price, categoryId, today) {
    const numbers = await this.getSafeToSpend(today);
    // How much extra money the user would need.
    const shortfall = Math.max(0, price - numbers.safe);

    const result = {
      price: price,
      numbers: numbers,
      remaining: numbers.safe - price,
      shortfall: shortfall,
      weeklySaving4: Math.ceil(shortfall / 4),
      answer: "yes",
      reason: "Fits within the checked allowances.",
    };

    // Costs more than is safe to spend.
    if (price > numbers.safe) {
      result.answer = "no";
      result.reason = "Above the overall allowance.";
      return result;
    }

    // Look up the category's remaining budget, if one was chosen.
    if (categoryId) {
      result.categoryRemaining = await this.budgetRemaining(categoryId, today);
    }

    // Uses most of what's safe to spend.
    if (price >= numbers.safe * TIGHT_PERCENT) {
      result.answer = "tight";
      result.reason = "Uses at least 80% of the allowance.";
      return result;
    }

    // Fits overall, but not in the chosen category.
    if (categoryId && price > result.categoryRemaining) {
      result.answer = "tight";
      result.reason = "Above the remaining category budget.";
    }

    return result;
  }
}
