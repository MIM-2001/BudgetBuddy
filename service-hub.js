import { today } from './helpers.js';

// SERVICE HUB / FACADE:
// Controllers talk ONLY to this Facade. It delegates to the proper Service.
// It does not create Models or call DAOs itself.
export class ServiceHub {
    constructor(services) {
        this.transactionService = services.transaction;
        this.budgetService = services.budget;
        this.recurringService = services.recurring;
        this.spendingService = services.spending;
        this.challengeService = services.challenge;
        this.setupService = services.setup;
        this.profileService = services.profile;
    }

    // TRANSACTIONS
    // A one-time transaction goes straight to TransactionService (Save Transaction diagram).
    // A recurring item is added by RecurringService; then SpendingService records any
    // payments already due, and SetupService updates the budgets for new income.
    async saveTransaction(item, date) {
        if (item.repeating) {
            const saved = await this.recurringService.addRecurringTransaction(
                item.type, item.name, item.categoryId, item.amount,
                item.frequency, item.days, item.startDate);
            await this.spendingService.recordDuePayments(date);
            if (item.type === 'income') {
                await this.setupService.updateBudgets(date);
            }
            // Recording moved its next date forward, so send back the up-to-date item.
            return await this.recurringService.getRecurringTransaction(saved.id);
        }
        return await this.transactionService.addTransaction(
            item.type, item.name, item.categoryId, item.amount, item.date, date);
    }

    async getTransactions() {
        return await this.transactionService.getTransactions();
    }

    async deleteTransaction(id) {
        return await this.transactionService.deleteTransaction(id);
    }

    // BUDGETS
    // The budget categories, for category lists (no spending totals needed).
    async getBudgets() {
        return await this.budgetService.getBudgets();
    }

    async getBudgetPlan(date) {
        return await this.spendingService.getBudgetPlan(date);
    }

    async previewBudget(item, date) {
        return await this.spendingService.previewBudget(item, date);
    }

    async saveBudgetPlan(items, date) {
        return await this.spendingService.saveBudgetPlan(items, date);
    }

    // Checks recurring expenses first, so it goes through SpendingService.
    async deleteBudget(id) {
        return await this.spendingService.deleteBudget(id);
    }

    // RECURRING PAYMENTS
    // Record payments due since the last visit, then update budgets for income changes.
    async refresh(date) {
        await this.spendingService.recordDuePayments(date);
        await this.setupService.updateBudgets(date);
    }

    async getRecurringItems() {
        return await this.recurringService.getRecurringTransactions();
    }

    // Returns the stopped item so the page can redraw just that row.
    async stopRecurring(id, date = today()) {
        const recurringTransaction = await this.recurringService.stop(id);
        await this.setupService.updateBudgets(date);
        return recurringTransaction;
    }

    // Returns the changed item so the page can redraw just that row.
    async changeRecurringAmount(id, amount, date = today()) {
        const recurringTransaction = await this.recurringService.changeAmount(id, amount);
        await this.setupService.updateBudgets(date);
        return recurringTransaction;
    }

    // AFFORDABILITY / OVERVIEW
    async canAfford(price, categoryId, date) {
        return await this.spendingService.evaluatePurchase(price, categoryId, date);
    }

    async getDashboard(date) {
        return await this.spendingService.getDashboard(date);
    }

    // CHALLENGES
    async getChallenges(date) {
        return await this.challengeService.getChallenges(date);
    }

    async respondToChallenge(idea, accept, date) {
        return await this.challengeService.respond(idea, accept, date);
    }

    // FIRST-TIME SETUP
    async setupState() {
        return await this.setupService.setupState();
    }

    async finishIncomeSetup(date) {
        return await this.setupService.finishIncomeSetup(date);
    }

    async finishSetup() {
        return await this.setupService.finishSetup();
    }

     // LOGIN / PROFILE
    loginLocal() 
    {
        return this.profileService.loginLocal();
    }

    async loginWithGoogle() 
    {
        return await this.profileService.loginWithGoogle();
    }

    async loadProfile() 
    {
        return await this.profileService.loadProfile();
    }

    isGoogleUser() 
    {
        return this.profileService.isGoogleUser();
    }

    async updateProfile(name, photo) 
    {
        return await this.profileService.updateProfile(name, photo);
    }

    signOut() 
    {
        return this.profileService.signOut();
    }

    // wipe all saved data
    async wipeAll() 
    {
        return await this.profileService.wipeAll();
    }
    //transfer data to google
    async transfer() 
    {
        return await this.profileService.transfer();
    }
}
