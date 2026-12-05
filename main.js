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
import { ChallengeService } from './services/challenge-service.js';
import { SetupService } from './services/setup-service.js';
import { ProfileService } from './services/profile-service.js';


import 
{
    OverviewView, TransactionView, BudgetView,
    RecurringView, AffordabilityView, ChallengesView, SetupView,
    LoginView, ProfileView, showError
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
    // Transaction, Recurring and Budget only use their own data.
    // Spending, Challenge and Setup combine other Services.
    const transaction = new TransactionService(transactionDAO);
    const recurring = new RecurringService(recurringDAO);
    const budget = new BudgetService(budgetDAO);
    const spending = new SpendingService(budget, transaction, recurring);
    const challenge = new ChallengeService(challengeDAO, budget, transaction);
    const profile = new ProfileService(profileDAO, cacheManager, storageManager, createGoogleStorage);
    const setup = new SetupService(profile, budget, recurring);

    // Step 3: The Facade coordinates from controllers to Services
  const serviceHub = new ServiceHub
    ({
        transaction, budget, recurring, spending, challenge, setup, profile
    });
    // Every app page reads these four types, so they are downloaded at the same
    // time when a page opens instead of one after another (matters for Google Drive).
    const loadStartupData = () => cacheManager.loadTypes([
        profileDAO.type, budgetDAO.type, recurringDAO.type, transactionDAO.type
    ]);
    return { storageManager, cacheManager, serviceHub, loadStartupData };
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

    const { serviceHub, loadStartupData } = buildBudgetBuddy(chooseStorage(login));

    const controllers = {
        index: new OverviewController(new OverviewView(), serviceHub),
        transactions: new TransactionController(new TransactionView(), serviceHub),
        budgets: new BudgetController(new BudgetView(), serviceHub),
        recurring: new RecurringController(new RecurringView(), serviceHub),
        affordability: new AffordabilityController(new AffordabilityView(), serviceHub),
        challenges: new ChallengesController(new ChallengesView(), serviceHub),
        setup: new SetupController(new SetupView(), serviceHub),
        profile: new ProfileController(new ProfileView(), serviceHub)
    };

    // main.js handles setup checks and starts the Controller for this HTML page.
    const date = today();
    // Download the data every page needs all at once (one wait instead of four).
    await loadStartupData();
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
    // Due recurring payments were recorded above when the page opened,
    // so clicks don't refresh again; they only do their own action.
    if (controller.view.bind) {
        controller.view.bind(controller, runAction);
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
