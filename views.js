import { today, parseDate, validAmount, money } from './helpers.js';

// VIEWS: The actual pages and forms are in .html files.
// These classes read existing form fields, listen for clicks,
// and fill in table rows and text after the data changes.
// Find an existing HTML element by its ID.
function element(id) {
    return document.getElementById(id);
}

// Show or hide an existing part of the page.
function show(id, visible) {
    element(id).hidden = !visible;
}

// Put text inside an existing HTML element.
function setText(id, text) {
    element(id).textContent = text;
}

// Make a new table cell containing plain text.
function addCell(row, text) {
    const cell = document.createElement('td');
    cell.textContent = text;
    row.appendChild(cell);
    return cell;
}

// Add a row containing plain text cells and return it for adding buttons.
function addRow(tableId, values) {
    const row = document.createElement('tr');
    for (const value of values) addCell(row, value);
    element(tableId).appendChild(row);
    return row;
}

// Make a button and connect its click function.
function createButton(text, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.addEventListener('click', action);
    return button;
}

// Create an input field in a table cell.
function addInput(cell, type, value = '') {
    const input = document.createElement('input');
    input.type = type;
    if (type === 'checkbox') input.checked = value;
    else input.value = value;
    if (type === 'number') input.step = '0.01';
    cell.appendChild(input);
    return input;
}

// Connect a form submission to its Controller action.
function onSubmit(id, runAction, action) {
    element(id).addEventListener('submit', (event) => {
        event.preventDefault();
        runAction(() => action(event.target));
    });
}

// Put budget names into a category dropdown.
function populateCategories(id, categories, blankText = '') {
    const select = element(id);
    const selected = select.value;
    select.replaceChildren();

    if (blankText) {
        const option = document.createElement('option');
        option.value = '';
        option.textContent = blankText;
        select.appendChild(option);
    }
    for (const category of categories) {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
    }
    if (categories.some(category => category.id === selected)) select.value = selected;
}

// Convert dollars from a form into whole cents.
function readAmount(value, allowZero = false) {
    const text = String(value || '').trim();
    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
        throw new Error('Enter dollars and cents, such as 15.50.');
    }
        // The rest of the app uses cents, so convert the form value here.
    const cents = Math.round(Number(text) * 100);
    validAmount(cents, allowZero);
    return cents;
}

// Collect the transaction and repeat settings from a form.
function readTransaction(form, alwaysRecurring) {
    const data = new FormData(form);
    const type = data.get('type');
    const date = data.get('date') || today();
    const categoryId = type === 'expense' ? data.get('categoryId') || '' : '';
    parseDate(date);
    if (type === 'expense' && !categoryId) {
        throw new Error('Choose a budget category for this expense.');
    }

    const repeating = alwaysRecurring || data.get('repeating') === 'on';
    const frequency = repeating ? data.get('frequency') || 'monthly' : '';
    let days = [];
    if (repeating && frequency === 'days') {
        const text = String(data.get('days') || '').trim();
        if (!/^\d{1,2}(\s*,\s*\d{1,2})*$/.test(text)) {
            throw new Error('Enter days like 1,15.');
        }
        days = text.split(',').map(day => Number(day.trim()));
    }

    return {
        type,
        name: data.get('name'),
        amount: readAmount(data.get('amount')),
        date,
        startDate: date,
        categoryId,
        repeating,
        frequency,
        days
    };
}

// Fills in the monthly totals and budget table.
export class OverviewView {
    // Show the monthly numbers and update the budget table.
    render(data, date) {
        setText('overviewDate', 'As of ' + date);
        setText('monthlyIncome', money(data.income));
        setText('monthlySpent', money(data.spent));
        setText('upcomingBills', money(data.bills));
        setText('incomeBuffer', money(data.buffer));
        setText('safeToSpend', money(data.safe));
        show('budgetWarning', data.overAllocated);

        element('overviewBudgetRows').replaceChildren();
        for (const budget of data.budgets) {
            addRow('overviewBudgetRows', [budget.name, money(budget.amount), money(budget.spent)]);
        }
    }
}

// Handles the transaction form and displays the transaction table.
export class TransactionView {
    // Connect the Save button and form changes to the Controller.
    bind(controller, runAction) {
        this.onDelete = (id) => runAction(async () => {
            await controller.handleDelete(id);
            await controller.show(today());
        });

        element('transactionDate').value = today();
        const type = element('transactionType');
        const repeat = element('transactionRepeating');
        const frequency = element('transactionFrequency');

        function updateFields() {
            show('transactionCategoryGroup', type.value === 'expense');
        }
        for (const input of [type]) {
            input.addEventListener('change', updateFields);
        }
        updateFields();

        // A submit event happens when the user clicks Save on this form.
        onSubmit('transactionForm', runAction, async (form) => 
        {
            await controller.handleSave(form, today());
            form.reset();
            element('transactionDate').value = today();
            updateFields();
            await controller.show(today());
        });
    }

    // Read the transaction fields and return the entered values.
    readInput(form, alwaysRecurring = false) {
        return readTransaction(form, alwaysRecurring);
    }

    // Show all saved transactions in the existing table.
    render(transactions, budgets) {
        populateCategories('transactionCategory', budgets, 'Choose a category');
        // Rebuild the list from the latest data each time it changes.
        element('transactionRows').replaceChildren();
        show('transactionsTable', transactions.length > 0);
        show('noTransactions', transactions.length === 0);

        for (const transaction of transactions) {
            const row = addRow('transactionRows', [
                transaction.date, transaction.type, transaction.name,
                money(transaction.amount), transaction.categoryName || '-',
                transaction.recurring ? 'Yes' : 'No'
            ]);
            addCell(row, '').appendChild(createButton('Delete', () => {
                if (confirm('Delete this transaction?')) this.onDelete(transaction.id);
            }));
        }
    }
}

// Handles the budget form and displays budget categories.
export class BudgetView {
    bind(controller, runAction) {
        this.onDelete = (budget) => runAction(async () => {
            if (!confirm('Delete the "' + budget.name + '" category? Historical transactions will remain saved.')) {
                return;
            }
            await controller.handleDelete(budget.id);
            await controller.show(today());
            const notice = element('notice');
            notice.textContent = 'Budget category deleted.';
            notice.classList.remove('error');
            notice.hidden = false;
        });
        this.onPreview = (row) => {
            const editNumber = row.editNumber;
            runAction(async () => {
                const result = await controller.handlePreview(this.readRow(row), today());
                if (row.editNumber === editNumber) {
                    row.amount.value = (result.amount / 100).toFixed(2);
                    row.percentage.value = result.percentage.toFixed(2);
                }
            });
        };
        this.newRow = {
            budget: { name: '' }, source: 'percentage', editNumber: 0,
            amount: element('newBudgetAmount'),
            percentage: element('newBudgetPercentage'),
            flexible: element('newBudgetFlexible')
        };
        this.connectRow(this.newRow);
        onSubmit('budgetPlanForm', runAction, async (form) => {
            await controller.handleSave(form, today());
            form.reset();
            await controller.show(today());
            const notice = element('notice');
            notice.textContent = 'Budget plan saved.';
            notice.classList.remove('error');
            notice.hidden = false;
        });
    }

    // Remember which field the user edited. The Service does the conversion.
    connectRow(row) {
        for (const source of ['amount', 'percentage']) {
            row[source].addEventListener('input', () => {
                row.source = source;
                row.editNumber++;
            });
            row[source].addEventListener('change', () => this.onPreview(row));
        }
    }

    readRow(row) {
        const item = {
            id: row.budget.id, name: row.budget.name,
            flexible: row.flexible.checked, source: row.source
        };
        if (row.source === 'amount') {
            item.amount = readAmount(row.amount.value, true);
        } else if (row.source === 'percentage') {
            item.percentage = row.percentage.value;
        }
        return item;
    }

    readInput(form) {
        const items = this.inputs.map(row => this.readRow(row));
        const data = new FormData(form);
        const name = String(data.get('name') || '').trim();
        if (name !== '' || this.newRow.amount.value !== '' || this.newRow.percentage.value !== '') {
            const item = this.readRow(this.newRow);
            item.name = name;
            items.push(item);
        }
        return items;
    }

    render(plan) {
        setText('budgetIncome', 'Recurring monthly income: ' + money(plan.income));
        element('budgetRows').replaceChildren();
        this.inputs = [];
        this.newRow.source = 'percentage';
        this.newRow.editNumber++;
        for (const budget of plan.budgets) {
            const tableRow = addRow('budgetRows', [budget.name, money(budget.spent)]);
            const amount = addInput(addCell(tableRow, ''), 'number', (budget.amount / 100).toFixed(2));
            let percentage = '';
            if (Number.isFinite(budget.percentage)) {
                percentage = budget.percentage.toFixed(2);
            }
            const percentageInput = addInput(addCell(tableRow, ''), 'number', percentage);
            const flexible = addInput(addCell(tableRow, ''), 'checkbox', budget.flexible);
            amount.min = '0';
            amount.required = true;
            percentageInput.min = '0';
            percentageInput.max = '100';
            percentageInput.required = true;
            amount.setAttribute('aria-label', 'Monthly limit for ' + budget.name);
            percentageInput.setAttribute('aria-label', 'Percentage for ' + budget.name);
            flexible.setAttribute('aria-label', 'Allow challenges for ' + budget.name);
            const row = {
                budget, amount, percentage: percentageInput, flexible,
                source: 'keep', editNumber: 0
            };
            this.connectRow(row);
            this.inputs.push(row);
            addCell(tableRow, '').appendChild(createButton('Delete', () => this.onDelete(budget)));
        }
    }
}

// Displays recurring payments and their edit or stop buttons (not a visual calendar).
export class RecurringView {
    // Connect the recurring-item form to the Controller.
    bind(controller, runAction) {
        this.onStop = (id) => runAction(async () => {
            await controller.handleStop(id);
            await controller.show(today());
        });
        this.onAmountChange = (item) => runAction(async () => {
            await controller.handleChangeAmount(item);
            await controller.show(today());
        });

        element('recurringDate').value = today();
        function updateFields() {
            show('recurringCategoryGroup', element('recurringType').value === 'expense');
            show('recurringDaysGroup', element('recurringFrequency').value === 'days');
        }
        element('recurringType').addEventListener('change', updateFields);
        element('recurringFrequency').addEventListener('change', updateFields);
        updateFields();

        onSubmit('recurringForm', runAction, async (form) => {
            await controller.handleAdd(form, today());
            form.reset();
            element('recurringDate').value = today();
            updateFields();
            await controller.show(today());
        });
    }

    // Read the replacement amount for a recurring item.
    readAmountInput(value) {
        return { id: value.id, amount: readAmount(value.amount) };
    }

    // Show recurring items and their Change and Stop controls.
    render(items, budgets) {
        populateCategories('recurringCategory', budgets, 'Choose a category');
        element('recurringRows').replaceChildren();
        show('recurringTable', items.length > 0);
        show('noRecurring', items.length === 0);

        for (const item of items) {
            const row = addRow('recurringRows', [
                item.name, item.type, money(item.amount),
                item.frequency + (item.days.length ? ' (' + item.days.join(',') + ')' : ''),
                item.active ? item.nextDate : 'Stopped'
            ]);
            const cell = addCell(row, '');
            if (!item.active) continue;

            const amount = addInput(cell, 'number');
            amount.placeholder = 'New amount';
            amount.setAttribute('aria-label', 'New payment amount for ' + item.name);
            cell.appendChild(createButton('Change', () => {
                this.onAmountChange({ id: item.id, amount: amount.value });
            }));
            cell.appendChild(createButton('Stop', () => {
                if (confirm('Stop future repeats?')) this.onStop(item.id);
            }));
        }
    }
}

// Reads the purchase form and shows the affordability answer.
export class AffordabilityView {
    // Remember the last price that was checked.
    constructor() {
        this.checkedPrice = 0;
    }

    // Connect the Check and Record Purchase forms.
    bind(controller, runAction) {
        // Checking a price does not record it as an expense.
        onSubmit('affordabilityForm', runAction, async (form) => {
            await controller.handleCheckClicked(form, today());
        });
        // This separate form records the purchase if the user wants to.
        onSubmit('recordPurchaseForm', runAction, async (form) => {
            await controller.handleRecordClicked(form, today());
            show('affordabilityResult', false);
        });
    }

    // Fill the budget-category dropdowns.
    form(budgets) {
        populateCategories('affordabilityCategory', budgets, 'Any category');
        populateCategories('purchaseCategory', budgets, 'Choose a category');
    }

    // Read the price and optional category to check.
    readInput(form) {
        const data = new FormData(form);
        return { price: readAmount(data.get('price')), categoryId: data.get('categoryId') || '' };
    }

    // Display the affordability answer and supporting amounts.
    showResult(result, input, budgets) {
        show('affordabilityResult', true);
        this.checkedPrice = input.price;
        setText('affordabilityAnswer', 'Result: ' + result.answer.toUpperCase());
        setText('affordabilityReason', result.reason);
        setText('affordabilityNumbers',
            'Safe to spend: ' + money(result.numbers.safe) +
            '. Purchase: ' + money(result.price) +
            '. Remaining afterward: ' + money(result.remaining) + '.');
        setText('affordabilityShortfall', result.shortfall > 0
            ? 'Short by ' + money(result.shortfall) +
              '. Save about ' + money(result.weeklySaving4) + ' per week for 4 weeks.'
            : '');

        populateCategories('purchaseCategory', budgets, 'Choose a category');
        if (input.categoryId) element('purchaseCategory').value = input.categoryId;
    }

    // Read the details needed to record the checked purchase.
    readExpenseInput(form) {
        const data = new FormData(form);
        if (!data.get('categoryId')) throw new Error('Choose a category to record this purchase.');
        return {
            name: data.get('name') || '',
            price: this.checkedPrice,
            categoryId: data.get('categoryId')
        };
    }
}

// Displays challenge ideas and their Accept or Deny buttons.
export class ChallengesView {
    // Connect challenge buttons to the Controller.
    bind(controller, runAction) {
        this.onRespond = (key, answer) => runAction(async () => {
            await controller.handleRespond({ key, answer }, today());
            await controller.show(today());
        });
    }

    // Show available recommendations, or explain why there are none.
    render(data) {
        element('challengeRows').replaceChildren();
        if (data.daysRemaining > 0) {
            setText('challengeStatus', 'Track spending for ' + data.daysRemaining + ' more days to get recommendations.');
            show('challengesTable', false);
            return;
        }
        if (data.ideas.length === 0) {
            setText('challengeStatus', 'No recommendations available right now.');
            show('challengesTable', false);
            return;
        }

        setText('challengeStatus', 'Recommendations are based on the last 28 days of spending.');
        show('challengesTable', true);
        for (const idea of data.ideas) {
            const row = addRow('challengeRows', [
                idea.categoryName, money(idea.current),
                money(idea.recommended), money(idea.spent)
            ]);
            const cell = addCell(row, '');
            cell.appendChild(createButton('Accept', () => this.onRespond(idea.key, 'accept')));
            cell.appendChild(createButton('Deny', () => this.onRespond(idea.key, 'deny')));
        }
    }

    // Match the clicked recommendation to its current details.
    readInput(form, ideas) {
        const idea = ideas.find(item => item.key === form.key);
        if (!idea) throw new Error('That recommendation changed. Refresh the page.');
        if (form.answer !== 'accept' && form.answer !== 'deny') throw new Error('Choose Accept or Deny.');
        return { idea, accept: form.answer === 'accept' };
    }
}

// Handles the first-time setup forms and lists.
export class SetupView {
    // Connect the first-time income and expense forms.
    bind(controller, runAction) {
        for (const [formId, dateId] of [
            ['setupIncomeForm', 'setupIncomeDate'],
            ['setupExpenseForm', 'setupExpenseDate']
        ]) {
            element(dateId).value = today();
            onSubmit(formId, runAction, async (form) => {
                await controller.handleAdd(form, today());
                form.reset();
                element(dateId).value = today();
                await controller.show(today());
            });
        }
        element('finishIncome').addEventListener('click', () => runAction(async () => {
            await controller.handleFinishIncome(today());
            await controller.show(today());
        }));
        element('finishSetup').addEventListener('click', () => runAction(async () => {
            await controller.handleFinish();
            window.location.assign('index.html');
        }));
    }

    // Show the current setup step and what was entered.
    render(stage, items, budgets) {
        show('incomeSetup', stage === 'income');
        show('expenseSetup', stage !== 'income');
        for (const id of ['setupIncomeList', 'setupExpenseList', 'setupBudgetList']) {
            element(id).replaceChildren();
        }
        for (const item of items) {
            const list = element(item.type === 'income' ? 'setupIncomeList' : 'setupExpenseList');
            const entry = document.createElement('li');
            entry.textContent = item.name + ': ' + money(item.amount) + ' / ' + item.frequency;
            list.appendChild(entry);
        }
        for (const budget of budgets) {
            const entry = document.createElement('li');
            entry.textContent = budget.name + ': ' + money(budget.amount);
            element('setupBudgetList').appendChild(entry);
        }
        populateCategories('setupExpenseCategory', budgets, 'Choose a category');
    }

    
}

// Connects the local and Google buttons on login.html to the Controller.
export class LoginView {
    bind(controller, runAction) {

        element('localButton').addEventListener('click', () => 
        {
            runAction(() => controller.handleLocal());
        });
        element('googleButton').addEventListener('click', () => 
        {
            runAction(() => controller.handleGoogle());
        });
    }

    // After logging in, go to dashboard
    goToApp() {
        window.location.href = 'index.html';
    }
}

export class ProfileView {
    // Connect the form and buttons to the Controller.
    bind(controller, runAction) 
    {
        onSubmit('profileForm', runAction, async (form) => 
        {
            await controller.handleSave(form);
            element('photoInput').value = '';
            await controller.show(today());
        });

        element('googleSignInButton').addEventListener('click', () => 
        {
            runAction(() => controller.handleGoogleSignIn());
        });
        element('signOutButton').addEventListener('click', () => 
        {
            runAction(() => controller.handleSignOut());
        });
        element('wipeButton').addEventListener('click', () => 
        {
            if (confirm('delete all data?')) {
                runAction(() => controller.handleWipe());
            }
        });
    }

    // if user saves check new data (photo,name) local only
    async readInput(form) 
    {
        const data = new FormData(form);
        const file = data.get('photo');
        let photo = '';
        //empty file is still a file so need a size check
        if (file && file.size > 0) 
        {
            photo = await readPhoto(file);
        }
        //return name of photo
        return { name: String(data.get('name') || ''), photo: photo };
    }

    // Show the saved profile. Google users can't edit it or sign in again.
    render(profile, isGoogle) 
    {
        setText('profileName', profile.name);
        if (profile.photo)
        {
            element('photoPreview').src = profile.photo;
        }
        show('photoPreview', Boolean(profile.photo));
        element('nameInput').disabled = isGoogle;
        element('photoInput').disabled = isGoogle;
        show('saveButton', !isGoogle);
        show('googleSignInButton', !isGoogle);
        show('signOutButton', isGoogle);
    }

    // Ask popup before transfer
    askTransfer() {
        
        return confirm('Copy your data from this browser to your Google account and overwrite existing data?');
    }

    goToApp() {
        window.location.href = 'index.html';
    }

    goToLogin() {
        window.location.href = 'login.html';
    }
}

function readPhoto(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Could not read that picture.'));
        reader.readAsDataURL(file);
    });
}