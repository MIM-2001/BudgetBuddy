// SETUP SERVICE: Keeps initial setup state out of the Facade.
export class SetupService {
    constructor(profileDAO, budgetDAO, budgetService) {
        this.profileDAO = profileDAO;
        this.budgetDAO = budgetDAO;
        this.budgetService = budgetService;
    }

    // Stage is 'income' until starter budgets exist, then 'expenses'.
    async setupState() {
        const profile = await this.profileDAO.getProfile();
        const budgets = await this.budgetDAO.getBudgets();
        return {
            complete: Boolean(profile?.setupComplete),
            //stage is income if no budgets yet
            stage: budgets.length === 0 ? 'income' : 'expenses'
        };
    }

    async finishIncomeSetup(date) {
        await this.budgetService.createStarterBudgets(date);
    }

    async finishSetup() {
        const profile = (await this.profileDAO.getProfile()) || { name: '', photo: ''};
        await this.profileDAO.saveProfile({ ...profile, setupComplete: true });
    }
}
