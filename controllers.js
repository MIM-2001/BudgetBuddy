// CONTROLLERS: Receive user actions from Views and call the ServiceHub.
// No HTML creation, no direct storage access, and no financial calculations.
// After an action, the Controller decides what happens next (clear the form,
// update the page); the View only does what it is told.
// Saves return the saved object, so only the changed row is updated
// instead of reloading the whole page (see the Save Transaction diagram).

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
        const budgets = await this.serviceHub.getBudgets();
        this.view.render(transactions, budgets);
    }

    // Read the form, ask the ServiceHub to save the entry,
    // then add the saved transaction to the table ("add to display list").
    async handleSave(form, date) {
        const transaction = this.view.readInput(form);
        const saved = await this.serviceHub.saveTransaction(transaction, date);
        this.view.clearForm(form);
        this.view.addTransaction(saved);
    }

    // Ask the ServiceHub to remove a transaction, then remove its row.
    async handleDelete(id) {
        await this.serviceHub.deleteTransaction(id);
        this.view.removeTransaction(id);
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

    // Saving can change every row (percentages are recalculated), so the table
    // is redrawn from the plan the save returns. Nothing is loaded a second time.
    async handleSave(form, date) {
        const items = this.view.readInput(form);
        const plan = await this.serviceHub.saveBudgetPlan(items, date);
        this.view.clearForm(form);
        this.view.render(plan);
        this.view.showSaved();
    }

    // Delete one category, then redraw the table from the updated plan.
    async handleDelete(id, date) {
        await this.serviceHub.deleteBudget(id);
        const plan = await this.serviceHub.getBudgetPlan(date);
        this.view.render(plan);
        this.view.showDeleted();
    }
}

// Handles repeating payments and income entries.
export class RecurringController {
    // Keep the recurring-items View and ServiceHub.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Get recurring rules and budget names for the page.
    async show(date) {
        const recurring = await this.serviceHub.getRecurringItems();
        const budgets = await this.serviceHub.getBudgets();
        this.view.render(recurring, budgets);
    }

    // Read the form (always repeating), ask the ServiceHub to save it,
    // then add the saved item to the table.
    async handleAdd(form, date) {
        const transaction = this.view.readInput(form);
        const saved = await this.serviceHub.saveTransaction(transaction, date);
        this.view.clearForm(form);
        this.view.addItem(saved);
    }

    // Stop one recurring rule, then redraw just its row.
    async handleStop(id, date) {
        const stopped = await this.serviceHub.stopRecurring(id, date);
        this.view.updateItem(stopped);
    }

    // Read a new amount, update the recurring rule, then redraw just its row.
    async handleChangeAmount(input, date) {
        const item = this.view.readAmountInput(input);
        const changed = await this.serviceHub.changeRecurringAmount(item.id, item.amount, date);
        this.view.updateItem(changed);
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
        const budgets = await this.serviceHub.getBudgets();
        this.view.form(budgets);
    }

    // Check the price and show the result without saving a purchase.
    async handleCheckClicked(form, date) {
        const input = this.view.readInput(form);
        const result = await this.serviceHub.canAfford(input.price, input.categoryId, date);
        // The category lists were filled when the page opened, so budgets aren't loaded again.
        this.view.showResult(result, input);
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
        this.view.removeIdea(response.idea.key);
    }
}

// Handles the steps a new user goes through.
export class SetupController {
    // Keep the setup View and ServiceHub.
    constructor(view, serviceHub) {
        this.view = view;
        this.serviceHub = serviceHub;
    }

    // Show whichever setup step the user is on.
    async show(date) {
        const stage = (await this.serviceHub.setupState()).stage;
        const items = await this.serviceHub.getRecurringItems();
        const budgets = await this.serviceHub.getBudgets();
        this.view.render(stage, items, budgets);
    }

    // Save a repeating income or expense from setup, then add it to its list.
    async handleAdd(form, date) {
        const transaction = this.view.readInput(form);
        const saved = await this.serviceHub.saveTransaction(transaction, date);
        this.view.clearForm(form);
        this.view.addItem(saved);
    }

    // Finish income setup and create the starter budgets.
    // This one reloads the page's data: the step changes and the new budgets appear.
    async handleFinishIncome(date) {
        await this.serviceHub.finishIncomeSetup(date);
        await this.show(date);
    }

    // Mark setup as finished so normal pages can open.
    async handleFinish() {
        await this.serviceHub.finishSetup();
        //GOTO index.html
        this.view.goToApp();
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

    // Save name and photo, then show the profile the save returns
    async handleSave(form) {
        const input = await this.view.readInput(form);
        const profile = await this.serviceHub.updateProfile(input.name, input.photo);
        this.view.clearForm();
        this.view.render(profile, this.serviceHub.isGoogleUser());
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


