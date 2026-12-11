
//Supply setup pages and determine if user needs to setup.
export class SetupService {
    constructor(profileService, budgetService, recurringService) 
    {
        this.profileService = profileService;
        this.budgetService = budgetService;
        this.recurringService = recurringService;
    }

    // Uses ProfileService (setup status), 
    // BudgetService (starter budgets) and RecurringService (income,expenses).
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

    //set it to finished in user profile then goto index page.
    async finishSetup() {
        // Setup can't finish until the income step has created the starter budgets.
        if ((await this.setupState()).stage === 'income') {
            throw new Error('Finish income setup first.');
        }
        await this.profileService.completeSetup();
    }
}
