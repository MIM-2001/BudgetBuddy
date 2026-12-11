import { TransactionModel } from "../models/transaction-model.js";

//Bussiness logic for transactions ONLY
// transactionDAO for saving and getting from stroage
export class TransactionService {
  constructor(transactionDAO) {
    this.transactionDAO = transactionDAO;
  }

  //add and validate transaction input is correct.
  //expense and income 
  async addTransaction(type, name, categoryId, amount, date, today, recurringId = "") {
    const transaction = new TransactionModel(
      type,
      name,
      categoryId,
      amount,
      date,
      recurringId,
    );
    transaction.validate(today);

    await this.transactionDAO.addTransaction(transaction);
    //if successfull save through DAO object is returned.
    return transaction;
  }

  //delete from cache and storage
  async deleteTransaction(id) {
    await this.transactionDAO.deleteTransaction(id);
  }

  //get from cacheManager and return DTO's in cache as models
  async getTransactions() {
    const dtos = await this.transactionDAO.getTransactions();
    const transactions = [];

    for (const dto of dtos) {
      transactions.push(this.toModel(dto));
    }
    return transactions;
  }

  // Add up expenses in a date range, optionally for one category.
  //needed by challenge specifically.
  async spentBetween(categoryId, from, through) {
    let total = 0;

   
    for (const transaction of await this.transactionDAO.getTransactions()) 
    {
       //filter out income
      if (transaction.type !== "expense")
      {
        continue;
      }
       //filter out of range transactions
      if (transaction.date < from || transaction.date > through) 
      {
        continue;
      }
      //if categoryID given then only that category is allowed.
      if (categoryId && transaction.categoryId !== categoryId) 
      {
        continue;
      }

      total = total + transaction.amount;
    }

    return total;
  }

  //monthly income for current month - (for first day to current day)
  async monthlyIncome(today) {
    //first day of the month
    const firstDay = today.slice(0, 7) + "-01";
    let total = 0;

    for (const transaction of await this.transactionDAO.getTransactions()) 
    {
      //In range of this month and income
      if (transaction.type === "income" && transaction.date >= firstDay && transaction.date <= today) 
      {
        total = total + transaction.amount;
      }
    }

    return total;
  }

  // Spending from the first day of the month up to the current date.
  async monthlySpent(categoryId, date) {
    const firstDay = date.slice(0, 7) + "-01";
    return await this.spentBetween(categoryId, firstDay, date);
  }

  // get month's income, spending, and money left.
  //for the dashboard.
  async summary(today) 
  {
    const income = await this.monthlyIncome(today);
    const spent = await this.monthlySpent("", today);

    return {income: income,spent: spent,left: income - spent,};
  }

  toModel(dto) 
  {
    return new TransactionModel(dto.type,dto.name,dto.categoryId,dto.amount,dto.date,dto.recurringId,dto.id,);
  }
}
