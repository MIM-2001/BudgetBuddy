
export class ProfileModel {
    //defaults to profile being blank. Every new Profile needs to complete setup
    //lastBudgetIncome: the recurring income the budgets were last calculated from
    constructor(name = '', photo = '', setupComplete = false, lastBudgetIncome = undefined)
    {
        this.name = name
        this.photo = photo
        this.setupComplete = setupComplete;
        this.lastBudgetIncome = lastBudgetIncome;
    }


}
