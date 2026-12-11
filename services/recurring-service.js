import { monthEnd } from '../helpers.js';
import { RecurringTransactionModel } from '../models/recurring-transaction-model.js';

// RECURRING SERVICE: repeating income and expenses.
// RecurringTransactionModel calculates dates; this Service saves via the DAOs.
export class RecurringService 
{
    constructor(recurringDAO) 
    {
        this.recurringDAO = recurringDAO;
    }

    // Load every recurring transaction from storage/cacheManager.
    async getRecurringTransactions() 
    {
        const dtos = await this.recurringDAO.getRecurringTransactions();
        const recurringTransactions = [];

        for (const dto of dtos) 
        {
            recurringTransactions.push(this.toModel(dto));
        }

        return recurringTransactions;
    }

    //get specific recurring transaction by id
    async getRecurringTransaction(id) 
    {
        const dto = await this.recurringDAO.getRecurringTransaction(id);
        return this.toModel(dto);
    }
    


    // Add a new recurringTransaction to storage/cacheManager.
    async addRecurringTransaction(type, name, categoryId, amount, frequency, days, startDate) 
    {
        const recurringTransaction = new RecurringTransactionModel(type, name, categoryId, amount, frequency, days, startDate);
        recurringTransaction.validate();

        //set next payment date for transaction
        recurringTransaction.nextDate = recurringTransaction.firstDate();

        // Save it to storage/cacheManager.
        await this.recurringDAO.addRecurringTransaction(recurringTransaction);
        //return to display in view
        return recurringTransaction;
    }

    // for every recurring Transaciton check 
    // if its next payment is due and return it
    //(returned to spending service which then uses it to create transactions)
    async getDueRecurringTransactions(today) 
    {
        const dueTransactions = [];

        for (const recurringTransaction of await this.getRecurringTransactions()) 
        {
            if (recurringTransaction.active && recurringTransaction.nextDate <= today) 
            {
                dueTransactions.push(recurringTransaction);
            }
        }

        return dueTransactions;
    }


    //advance a recurring transaction to its next payment date
    async advanceNextDate(id) 
    {
        const recurringTransaction = await this.getRecurringTransaction(id);
        recurringTransaction.nextDate = recurringTransaction.nextAfter(recurringTransaction.nextDate);
        await this.recurringDAO.editRecurringTransaction(recurringTransaction);
        return recurringTransaction.nextDate;
    }


    // Find bills still expected to be paid this month from
    //the recurring transactions
    async upcomingBills(today) 
    {
        const bills = [];
        const lastDay = monthEnd(today);

        for (const rule of await this.getRecurringTransactions()) 
        {
            //only want active and expenses
            if (!rule.active || rule.type !== 'expense') 
            {
                continue;
            }

            let next = rule.nextDate;
 
            // counting every expense until past end of month
            while (next <= lastDay) 
            {
                if (next > today) 
                {
                    bills.push({ name: rule.name, date: next, amount: rule.amount });
                }
                next = rule.nextAfter(next);
            }
        }

        return bills;
    }
    //total payments after today to end of month
    async unpaidTotalBills(today) 
    {
        let total = 0;

        for (const bill of await this.upcomingBills(today)) 
        {
            total = total + bill.amount;
        }

        return total;
    }
    //stop this from making future payments
    async stop(id) 
    {
        const recurringTransaction = await this.getRecurringTransaction(id);
        recurringTransaction.active = false;
        await this.recurringDAO.editRecurringTransaction(recurringTransaction);
        return recurringTransaction;
    }


    // Update the amount for future occurrences.
     async changeAmount(id, amount) 
    {
        const recurringTransaction = await this.getRecurringTransaction(id);
        recurringTransaction.amount = amount;
        recurringTransaction.validate();
        await this.recurringDAO.editRecurringTransaction(recurringTransaction);
        return recurringTransaction;
    }

    // how much income user can expect from recurring transactions this month
    async monthlyRecurringIncome(today)
    {
        let total = 0;

        for (const recurringTransaction of await this.getRecurringTransactions()) 
        {
            if (recurringTransaction.active && recurringTransaction.type === 'income' && recurringTransaction.startDate <= today) 
            {
                total = total + recurringTransaction.monthlyValue();
            }
        }

        return total;
        
    }

    

    toModel(dto) {
         return new RecurringTransactionModel(
            dto.type, dto.name, dto.categoryId, 
            dto.amount,dto.frequency, dto.days, dto.startDate,
             dto.nextDate, dto.active, dto.id);
    }
}
