import { AppError, ErrorType } from '../app-error.js';
import { addDays, makeDate, getYear, getMonth, getDay } from '../helpers.js';
import { MAX_AMOUNT } from './transaction-model.js';


// Represents ONE repeating income or expense (a schedule, not a recorded transaction).
export class RecurringTransactionModel 
{
    // Only stores values. Saved recurring transactions are loaded through here too,
    // so the checks are in validate() and run when one is added or changed.
    // nextDate is '' for a new one; the service sets it after validate().
    constructor(type, name, categoryId, amount, frequency, days, startDate, nextDate = '', active = true, id = crypto.randomUUID()) 
    {
        this.id = id;
        this.type = type;
        this.name = String(name).trim();
        this.categoryId = categoryId;
        this.amount = amount;
        this.frequency = frequency;
        this.startDate = startDate;
        this.nextDate = nextDate;
        this.active = active;

        // Keep each day once, in order. Old saved data may have no days list.
        // Days outside 1-31 are kept so validate() can report them.
        this.days = [...new Set(days || [])];
        this.days.sort((a, b) => a - b);
    }

    // Check this recurring transaction's own values.
    validate() 
    {
        // Type needs to be income or expense.
        if (this.type !== 'income' && this.type !== 'expense') 
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose income or an expense');
        }

        // Name can't be blank.
        if (!this.name)
        {
            throw new AppError(ErrorType.VALIDATION, 'A recurring transaction needs a name');
        }

        // An expense must have a budget category; income doesn't use one.
        // Same rule as TransactionModel, so every payment this makes can be saved.
        if (this.type === 'expense' && !this.categoryId)
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose a budget category for this expense.');
        }


        // Amount must be whole cents. Text the form couldn't read as dollars arrives as NaN.
        if (!Number.isInteger(this.amount)) 
        {
            throw new AppError(ErrorType.VALIDATION, 'Must be number');
        }
        // Amount must be above zero.
        if (this.amount < 1) 
        {
            throw new AppError(ErrorType.VALIDATION, 'Amount must be above zero.');
        }

        // Same cap as TransactionModel ($11,000.00 in cents), so each payment can be recorded.
        if (this.amount > MAX_AMOUNT)
        {
            throw new AppError(ErrorType.VALIDATION, 'Transaction limit of $11,000.');
        }

        // Frequency must be one the date math understands.
        if (this.frequency !== 'monthly' && this.frequency !== 'biweekly' && this.frequency !== 'days')
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose how often this repeats.');
        }

        // "Specific days" needs at least one day picked.
        if (this.frequency === 'days' && this.days.length === 0)
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose days from 1 to 31.');
        }

        // Start date can't be blank.
        if (!this.startDate) 
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose a start date.');
        }

        // Start date must be from 1900 through 2100.
        if (this.startDate < '1900-01-01' || this.startDate > '2100-01-01') 
        {
            throw new AppError(ErrorType.VALIDATION, 'Invalid date');
        }
        for (const day of this.days) 
        {
            if (day < 1 || day > 31) 
            {
                throw new AppError(ErrorType.VALIDATION, 'Invalid day entered');
            }
        }

    
    }


    //first payment date
    firstDate() 
    {
        if (this.frequency !== 'days') 
        {
            return this.startDate;
        }

        // if using days find first payment day on or after the start date
        return this.nextAfter(addDays(this.startDate, -1));
    }

    // The next payment date after the date given 
    nextAfter(date) 
    {
        // Every 2 weeks
        if (this.frequency === 'biweekly') 
        {
            return addDays(date, 14);
        }

        const year = getYear(date);
        const month = getMonth(date);

        // Monthly - same day, every month
        // makeDate - to calculate date next month or month after that
        if (this.frequency === 'monthly') 
        {
            return makeDate(year, month + 1, getDay(this.startDate));
        }
        //using specific day intervals
         // Return the first day still ahead this month.
        for (const day of this.days) 
        {
            const nextDay = makeDate(year, month, day);

            if (nextDay > date) 
            {
                return nextDay;
            }
        }

        //if no days left this month use next month.
        return makeDate(year, month + 1, this.days[0]);
    }

    // Estimated amount per month, used for budgets.
    monthlyValue() 
    {
        // Every 2 weeks = 26 payments a year
        if (this.frequency === 'biweekly') 
        {
            return Math.round(this.amount * 26 / 12);
        }

        // if using specific days
        if (this.frequency === 'days') 
        {
            return this.amount * this.days.length;
        }

        return this.amount;
    }
}


