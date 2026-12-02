// SERVICE HUB / FACADE:
// Controllers talk ONLY to this Facade. It delegates to the proper Service.
// It does not create Models or call DAOs itself.
export class ServiceHub {
    constructor(services) {
        this.transactionService = services.transaction;
        this.budgetService = services.budget;
        this.recurringService = services.recurring;
        this.spendingService = services.spending;
        this.affordabilityService = services.affordability;
        this.challengeService = services.challenge;
        this.setupService = services.setup;
        this.profileService = services.profile;
    }

    // TRANSACTIONS
    async saveTransaction(item, date) {
        if (item.repeating) {
            return await this.recurringService.add(item, date);
        }
        return await this.transactionService.addTransaction(item, date);
    }

    async getTransactions() {
        return await this.transactionService.getTransactions();
    }

    async deleteTransaction(id) {
        return await this.transactionService.deleteTransaction(id);
    }

    // BUDGETS
    async getBudgets(date) {
        return await this.budgetService.getBudgets(date);
    }

    async saveBudget(item, date) {
        return await this.budgetService.saveBudget(item, date);
    }

    // RECURRING PAYMENTS
    async refresh(date) {
        return await this.recurringService.recordDue(date);
    }

    async getRecurringItems() {
        return await this.recurringService.getRecurringItems();
    }

    async stopRecurring(id) {
        return await this.recurringService.stop(id);
    }

    async changeRecurringAmount(id, amount) {
        return await this.recurringService.changeAmount(id, amount);
    }

    // AFFORDABILITY / OVERVIEW
    async canAfford(price, categoryId, date) {
        return await this.affordabilityService.evaluatePurchase(price, categoryId, date);
    }

    async getDashboard(date) {
        const numbers = await this.affordabilityService.getSafeToSpend(date);
        const budgets = await this.budgetService.getBudgets(date);
        const summary = await this.spendingService.summary(date);
        let allocated = 0;
        for (const budget of budgets) {
            allocated += budget.amount;
        }
        return {
            ...numbers,
            spent: summary.spent,
            budgets: budgets,
            overAllocated: allocated > numbers.income
        };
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
