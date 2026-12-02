import {TransactionDTO,BudgetDTO,RecurringTransactionDTO,ChallengeDTO,ProfileDTO} from './dtos.js';

//parent 
export class RecordDAO 
{
    //connects DAO to local repo (cacheManager) and each dao has a string repersenting what data
    //it holds for when asking for requests from the cacheManager.
    constructor(cacheManager, type) 
    {
        this.cacheManager = cacheManager;
        // ex. "Transaction" or "Budget"
        this.type = type;
        //sets this DAO into list in CacheManager
        //This is so CacheManager knows what objects exist
        cacheManager.register(type)
    }

    //Each DAO has its own object to DTO method
    toDTO(model) 
    {

    }
}

export class TransactionDAO extends RecordDAO {
    constructor(cacheManager) {
        super(cacheManager, 'Transaction');
    }

    toDTO(transaction) {
        return new TransactionDTO(transaction);
    }

    getTransactions() {
        return this.cacheManager.get(this.type);
    }

    getTransaction(id) {
        return this.cacheManager.getById(this.type, id);
    }

    addTransaction(transaction) {
        return this.cacheManager.add(this.type, this.toDTO(transaction));
    }

    editTransaction(transaction) {
        return this.cacheManager.replaceById(this.type, this.toDTO(transaction));
    }

    deleteTransaction(id) {
        return this.cacheManager.removeById(this.type, id);
    }
}

export class BudgetDAO extends RecordDAO {
    constructor(cacheManager) {
        super(cacheManager, 'Budget');
    }

    toDTO(budget) {
        return new BudgetDTO(budget);
    }

    getBudgets() {
        return this.cacheManager.get(this.type);
    }

    getBudget(id) {
        return this.cacheManager.getById(this.type, id);
    }

    addBudget(budget) {
        return this.cacheManager.add(this.type, this.toDTO(budget));
    }

    editBudget(budget) {
        return this.cacheManager.replaceById(this.type, this.toDTO(budget));
    }

    deleteBudget(id) {
        return this.cacheManager.removeById(this.type, id);
    }
}

export class RecurringTransactionDAO extends RecordDAO {
    constructor(cacheManager) {
        super(cacheManager, 'RecurringTransaction');
    }

    toDTO(item) {
        return new RecurringTransactionDTO(item);
    }

    getRecurringTransactions() {
        return this.cacheManager.get(this.type);
    }

    getRecurringTransaction(id) {
        return this.cacheManager.getById(this.type, id);
    }

    addRecurringTransaction(item) {
        return this.cacheManager.add(this.type, this.toDTO(item));
    }

    editRecurringTransaction(item) {
        return this.cacheManager.replaceById(this.type, this.toDTO(item));
    }

    deleteRecurringTransaction(id) {
        return this.cacheManager.removeById(this.type, id);
    }
}

export class ChallengeDAO extends RecordDAO {
    constructor(cacheManager) {
        super(cacheManager, 'Challenge');
    }

    toDTO(challenge) {
        return new ChallengeDTO(challenge);
    }

    getChallenges() {
        return this.cacheManager.get(this.type);
    }

    getChallenge(id) {
        return this.cacheManager.getById(this.type, id);
    }

    addChallenge(challenge) {
        return this.cacheManager.add(this.type, this.toDTO(challenge));
    }

    updateChallenge(challenge) {
        return this.cacheManager.replaceById(this.type, this.toDTO(challenge));
    }
}

// One profile per storage
export class ProfileDAO extends RecordDAO {
    constructor(cacheManager) {
        super(cacheManager, 'Profile');
    }

    toDTO(profile) {
        return new ProfileDTO(profile);
    }

    // Returns nulls if it doesnt exist else return profile.
    async getProfile() {
        const dtos = await this.cacheManager.get(this.type);
        if (dtos.length === 0) {
            return null;
        }
        //return the only profile
        return dtos[0];
    }

    saveProfile(profile) {
        return this.cacheManager.set(this.type, [this.toDTO(profile)]);
    }
}