import { AppError, ErrorType } from '../app-error.js';

// Largest amount for one payment, in cents ($11,000.00).
// RecurringTransactionModel uses the same limit, so every payment it makes can be saved.
export const MAX_AMOUNT = 1100000;

// Repersents either an income or an expense. based on type
export class TransactionModel
{

    constructor(type, name, categoryId, amount, date, recurringId = '', id = crypto.randomUUID()) 
    {
        this.id = id;
        this.type = type;
        this.name = String(name).trim();
        this.amount = amount;
        this.date = date;
        this.categoryId = categoryId;
        this.recurringId = recurringId;
    }

     //validate all input fields
     //today: the current date, so a transaction can't be dated in the future.
     validate(today = '') 
     {
        // type needs to be income or expense
        if (this.type !== 'income' && this.type !== 'expense') 
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose income or expense.');
        }

        // Name blank
        if (!this.name) 
        {
            throw new AppError(ErrorType.VALIDATION, 'A transaction needs a name.');
        }


        // Amount must be integer
        // View will convert back to cents.
        if (!Number.isInteger(this.amount)) 
        {
            throw new AppError(ErrorType.VALIDATION, 'Amount must be a whole number');
        }

        // Amount must be above zero
        if (this.amount < 1) 
        {
            throw new AppError(ErrorType.VALIDATION, 'Amount must be above zero');
        }

        // Amount can't be more then $11,000.00
        //prevent fraud and to prevent LARGE numbers
        if (this.amount > MAX_AMOUNT)
        {
            throw new AppError(ErrorType.VALIDATION, 'Transaction limit of $11,000');
        }
         // check date blank
        if (!this.date) 
        {
            throw new AppError(ErrorType.VALIDATION, 'Choose a date');
        }
        //reject anything before and after certain dates
        if('1900-01-01' > this.date || this.date > '2100-01-01')
        {
            throw new AppError(ErrorType.VALIDATION, 'Invalid date');
        }

        // A one-time transaction can't be in the future; use a recurring item for that.
        if (today && this.date > today)
        {
            throw new AppError(ErrorType.VALIDATION, 'Actual transactions cannot be in the future. Use a recurring rule.');
        }

        // An expense must have a budget category; income doesn't use one.
        if (this.type === 'expense' && !this.categoryId)
         {
            throw new AppError(ErrorType.VALIDATION, 'Choose a budget category for this expense.');
        }
    }
}