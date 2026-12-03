// CONTROLLERS: Receive user actions from Views and call the ServiceHub.
// No HTML creation, no direct storage access, and no financial calculations.

// Gets the information that the Overview page needs.
export class OverviewController {
    // Remember the View and ServiceHub this Controller works with.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Ask for the current dashboard and give it to the View.
    async show(date) {
        const dashboard = await this.serviceHub.getDashboard(date);
        this.view.render(dashboard, date);
    }
}

// Handles requests to save, list, and delete transactions.
export class TransactionController {
    // Keep the parts needed for transaction actions.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Get the saved transactions and budgets for the table.
    async show(date) {
        const transactions = await this.serviceHub.getTransactions();
        const budgets = await this.serviceHub.getBudgets(date);
        this.view.render(transactions, budgets);
    }

    // Read the form and ask the ServiceHub to save the entry.
    async handleSave(form, date, alwaysRecurring = false) {
        const transaction = this.view.readInput(form, alwaysRecurring);
        await this.serviceHub.saveTransaction(transaction, date);
    }

    // Ask the ServiceHub to remove a transaction.
    async handleDelete(id) {
        await this.serviceHub.deleteTransaction(id);
    }
}

// Handles adding and editing budget categories.
export class BudgetController {
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    async show(date) {
        const plan = await this.serviceHub.getBudgetPlan(date);
        this.view.render(plan);
    }

    async handlePreview(item, date) {
        return await this.serviceHub.previewBudget(item, date);
    }

    async handleSave(form, date) {
        const items = this.view.readInput(form);
        await this.serviceHub.saveBudgetPlan(items, date);
    }

    async handleDelete(id) {
        await this.serviceHub.deleteBudget(id);
    }
}

// Handles repeating payments and income entries.
export class RecurringController {
    // Keep the recurring-items View and needed Controllers.
    constructor(view, serviceHub, transactionController) {
        this.view = view;
        this.serviceHub = serviceHub;
        this.transactionController = transactionController;
    }

    // Get recurring rules and budget names for the page.
    async show(date) {
        const recurring = await this.serviceHub.getRecurringItems();
        const budgets = await this.serviceHub.getBudgets(date);
        this.view.render(recurring, budgets);
    }

    // Use the transaction handler for a repeating payment.
    async handleAdd(form, date) {
        // Reuse the same validation for transaction forms.
        await this.transactionController.handleSave(form, date, true);
    }

    // Stop one recurring rule.
    async handleStop(id) {
        await this.serviceHub.stopRecurring(id);
    }

    // Read a new amount and update the recurring rule.
    async handleChangeAmount(input) {
        const item = this.view.readAmountInput(input);
        await this.serviceHub.changeRecurringAmount(item.id, item.amount);
    }
}

// Handles the purchase check and recording a purchase.
export class AffordabilityController {
    // Keep the affordability View and ServiceHub.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Fill the category options in the affordability form.
    async show(date) {
        const budgets = await this.serviceHub.getBudgets(date);
        this.view.form(budgets);
    }

    // Check the price and show the result without saving a purchase.
    async handleCheckClicked(form, date) {
        const input = this.view.readInput(form);
        const result = await this.serviceHub.canAfford(input.price, input.categoryId, date);
        const budgets = await this.serviceHub.getBudgets(date);
        this.view.showResult(result, input, budgets);
        return result;
    }

    // Create an expense when the user chooses to record the purchase.
    async handleRecordClicked(form, date) {
        const input = this.view.readExpenseInput(form);
        const transaction = {
            type: 'expense',
            name: input.name,
            amount: input.price,
            date: date,
            categoryId: input.categoryId,
            repeating: false
        };

        await this.serviceHub.saveTransaction(transaction, date);
    }
}

// Handles accepting or declining a budget recommendation.
export class ChallengesController {
    // Keep the challenge View and ServiceHub.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Get any current spending recommendations.
    async show(date) {
        const challenges = await this.serviceHub.getChallenges(date);
        this.view.render(challenges);
    }

    // Pass an Accept or Deny decision to the ServiceHub.
    async handleRespond(form, date) {
        const challenges = await this.serviceHub.getChallenges(date);
        const response = this.view.readInput(form, challenges.ideas);
        await this.serviceHub.respondToChallenge(response.idea, response.accept, date);
    }
}

// Handles the steps a new user goes through.
export class SetupController {
    // Keep the Views and Controllers used during setup.
    constructor(view, serviceHub, transactionController) {
        this.view = view;
        this.serviceHub = serviceHub;
        this.transactionController = transactionController;
    }

    // Show whichever setup step the user is on.
    async show(date) {
        const stage = (await this.serviceHub.setupState()).stage;
        const items = await this.serviceHub.getRecurringItems();
        const budgets = await this.serviceHub.getBudgets(date);
        this.view.render(stage, items, budgets);
    }

    // Save a repeating income or expense from setup.
    async handleAdd(form, date) {
        await this.transactionController.handleSave(form, date, true);
    }

    // Finish income setup and create the starter budgets.
    async handleFinishIncome(date) {
        await this.serviceHub.finishIncomeSetup(date);
    }

    // Mark setup as finished so normal pages can open.
    async handleFinish() {
        if ((await this.serviceHub.setupState()).stage === 'income') {
            throw new Error('Finish income setup first.');
        }

        await this.serviceHub.finishSetup();
    }
}



// Handles login for local or google
export class LoginController {
    // Keep the login View and the ServiceHub.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // local sign in
    async handleLocal() 
    {
        this.serviceHub.loginLocal();
        //GOTO index.html
        this.view.goToApp();
    }

    // tell facade to go run google popup and login
    async handleGoogle() {
        await this.serviceHub.loginWithGoogle();
        //GOTO index.html
        this.view.goToApp();
    }
}

// Handles the profile page: save, Google sign in, sign out, wipe.
export class ProfileController 
{
    constructor(view, serviceHub) 
    {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Load the profile and show it
    async show(date) 
    {
        const profile = await this.serviceHub.loadProfile();
        this.view.render(profile, this.serviceHub.isGoogleUser());
    }

    // Save name and photo
    async handleSave(form) {
        const input = await this.view.readInput(form);
        await this.serviceHub.updateProfile(input.name, input.photo);
    }

    // Sign in to Google and ask user to confirm transfer/overwrite
    async handleGoogleSignIn() 
    {
        await this.serviceHub.loginWithGoogle();
        //wait for user to answer
        if (this.view.askTransfer()) 
        {
            await this.serviceHub.transfer();
        }
        //GOTO index.html
        this.view.goToApp();
    }

    async handleSignOut() 
    {
        this.serviceHub.signOut();
        //GOTO login.html
        this.view.goToLogin();
    }

    // Delete all data and restart setup
    async handleWipe()
    {
        await this.serviceHub.wipeAll();
    }
}


