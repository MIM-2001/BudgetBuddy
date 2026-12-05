// SETUP SERVICE: Keeps initial setup state out of the Facade.
// Also recalculates the budgets when recurring income changes.
export class SetupService {
    constructor(profileService, budgetService, recurringService) 
    {
        this.profileService = profileService;
        this.budgetService = budgetService;
        this.recurringService = recurringService;
    }

    // Stage is 'income' until starter budgets exist, then 'expenses'.
    async setupState() 
    {
        const complete = await this.profileService.isSetupComplete();
        const budgets = await this.budgetService.getBudgets();
        //stage is income if no budgets yet
        let stage = 'expenses';
        if (budgets.length === 0) {
            stage = 'income';
        }
        return {
            complete: complete,
            stage: stage
        };
    }

    //logic for "Continue to budgets" button logic
    //Adds 
    async finishIncomeSetup(date) 
    {
        const income = await this.recurringService.monthlyRecurringIncome(date);
        await this.budgetService.createStarterBudgets(date, income);
        // Remember which income the budgets were calculated from.
        await this.profileService.setLastBudgetIncome(income);
    }

    // Recalculate the budgets when recurring income has changed since they were
    // last calculated (runs on page load and after recurring income changes).
    // Only when it changed: recalculating every time would undo accepted challenges.
    async updateBudgets(date)
    {
        const income = await this.recurringService.monthlyRecurringIncome(date);
        if (income === await this.profileService.getLastBudgetIncome())
        {
            return;
        }
        if (await this.budgetService.updateForIncome(date, income))
        {
            await this.profileService.setLastBudgetIncome(income);
        }
    }
    //set it to finished in user profile then goto index page.
    async finishSetup() {
        // Setup can't finish until the income step has created the starter budgets.
        if ((await this.setupState()).stage === 'income') {
            throw new Error('Finish income setup first.');
        }
        await this.profileService.completeSetup();
    }
}
