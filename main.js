// APP STARTUP / DEPENDENCY INJECTION:
// This is the one place that creates the data layer, Services, Facade and UI.
// Controllers -> Facade -> Service -> DAO -> CacheManager -> StorageManager -> Storage.

import { today } from './helpers.js';
import { readLogin } from './services/google-sign-in.js';
import { LocalStorage } from './data/storage/local-storage.js';
import { GoogleDriveStorage } from './data/storage/google-drive-storage.js';
import { StorageManager } from './data/storage-manager.js';
import { CacheManager } from './data/cache-manager.js';
import {
    TransactionDAO, BudgetDAO, RecurringTransactionDAO, ChallengeDAO, ProfileDAO
} from './data/daos.js';
import { ServiceHub } from './service-hub.js';
import { SpendingService } from './services/spending-service.js';
import { TransactionService } from './services/transaction-service.js';
import { BudgetService } from './services/budget-service.js';
import { RecurringService } from './services/recurring-service.js';
import { AffordabilityService } from './services/affordability-service.js';
import { ChallengeService } from './services/challenge-service.js';
import { SetupService } from './services/setup-service.js';
import { ProfileService } from './services/profile-service.js';


import 
{
    OverviewView, TransactionView, BudgetView,
    RecurringView, AffordabilityView, ChallengesView, SetupView,
    LoginView, ProfileView
} from './views.js';
import 
{
     OverviewController, TransactionController,
    BudgetController, RecurringController, AffordabilityController,
    ChallengesController, SetupController,
    LoginController, ProfileController
} from './controllers.js';
// create google storage
function createGoogleStorage(token) 
{
    return new GoogleDriveStorage(() => token);
}
//depending on login method choose storage
function chooseStorage(login) 
{
    if (login.mode === 'google') 
    {
        return createGoogleStorage(login.token);
    }
    return new LocalStorage();
}

export function buildBudgetBuddy(storage = new LocalStorage()) {
    // Step 1: Data layer. Storage -> StorageManager -> CacheManager -> DAOs.
    const storageManager = new StorageManager(storage);
    const cacheManager = new CacheManager(storageManager);
    const transactionDAO = new TransactionDAO(cacheManager);
    const budgetDAO = new BudgetDAO(cacheManager);
    const recurringDAO = new RecurringTransactionDAO(cacheManager);
    const challengeDAO = new ChallengeDAO(cacheManager);
    const profileDAO = new ProfileDAO(cacheManager);

    // Step 2: Services, each given only the DAOs/Services it needs.
    const transaction = new TransactionService(transactionDAO, budgetDAO);
    const recurring = new RecurringService(recurringDAO, transaction, budgetDAO);
    const budget = new BudgetService(budgetDAO, transaction, recurring, profileDAO);
    const spending = new SpendingService(budgetDAO, transaction, recurring);
    const affordability = new AffordabilityService(spending, recurring);
    const challenge = new ChallengeService(challengeDAO, budgetDAO, transaction);
    const setup = new SetupService(profileDAO, budgetDAO, budget);
    const profile = new ProfileService(profileDAO, cacheManager, storageManager, createGoogleStorage);

    // Step 3: The Facade coordinates from controllers to Services
  const serviceHub = new ServiceHub
    ({
        transaction, budget, recurring, spending, affordability, challenge, setup, profile
    });
    return { storageManager, cacheManager, serviceHub };
}

// Shared error display used by startup and UI actions; no PageView needed.
function showError(message) {
    const notice = document.getElementById('notice');
    if (!notice) return;
    notice.textContent = message;
    notice.classList.add('error');
    notice.hidden = false;
    notice.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Views receive this function to run Controller actions safely.
async function runAction(action) {
    try {
        await action();
    } catch (error) {
        showError(error.message);
        console.error(error);
    }
}

async function startBudgetBuddy() {
    const page = document.body.dataset.page;
    //no login yet just connect neccesary buttons
    if (page === 'login') 
    {
        const { serviceHub } = buildBudgetBuddy(new LocalStorage());
        const loginController = new LoginController(new LoginView(), serviceHub);
        loginController.view.bind(loginController, runAction);
        return;
    }
    //check login
    const login = readLogin();
    //send to login.html if not logged in
    if (login === null) 
    {
        window.location.replace('login.html');
        return;
    }

    const { serviceHub } = buildBudgetBuddy(chooseStorage(login));

    const transactionController = new TransactionController(new TransactionView(), serviceHub);
    const controllers = {
        index: new OverviewController(new OverviewView(), serviceHub),
        transactions: transactionController,
        budgets: new BudgetController(new BudgetView(), serviceHub),
        recurring: new RecurringController(new RecurringView(), serviceHub, transactionController),
        affordability: new AffordabilityController(new AffordabilityView(), serviceHub),
        challenges: new ChallengesController(new ChallengesView(), serviceHub),
        setup: new SetupController(new SetupView(), serviceHub, transactionController),
        profile: new ProfileController(new ProfileView(), serviceHub)
    };

    // main.js handles setup checks and starts the Controller for this HTML page.
    const date = today();
    const setupState = await serviceHub.setupState();

    if (!setupState.complete && page !== 'setup')
    {
        window.location.replace('setup.html');
        return;
    }
    if (setupState.complete && page === 'setup') 
    {
        window.location.replace('index.html');
        return;
    }

    // Record recurring payments due since the user's previous visit.
    if (setupState.complete) 
    {
        await serviceHub.refresh(date);
    }

    const controller = controllers[page];
    if (!controller) {
        showError('Unknown page.');
        return;
    }

    // Connect button/form events, then display the page's saved data.
    if (controller.view.bind) {
        const runPageAction = (action) => runAction(async () => {
            if (page !== 'setup') {
                await serviceHub.refresh(today());
            }
            await action();
        });
        controller.view.bind(controller, runPageAction);
    }
    await controller.show(date);
}

// Only launch the UI if we are actually in a browser. This lets Node test the Services.
if (typeof document !== 'undefined') {
    startBudgetBuddy().catch(error => {
        console.error(error);
        showError('BudgetBuddy could not start: ' + error.message);
    });
}
