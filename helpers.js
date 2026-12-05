import { AppError, ErrorType } from './app-error.js';

// Helpers shared by the different parts of BudgetBuddy.
// Saved dates use YYYY-MM-DD. All money is stored in whole cents.

// Return today's date in YYYY-MM-DD format.
export function today() {
    const date = new Date();
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();

    return makeDate(year, month, day);
}

//get year from calendar YYYY-MM-DD string 
export function getYear(text) 
{
    return Number(text.slice(0, 4));
}


//get month from calendar YYYY-MM-DD string 
export function getMonth(text) 
{
    return Number(text.slice(5, 7));
}

//get day from calendar YYYY-MM-DD string 
export function getDay(text) 
{
    return Number(text.slice(8, 10));
}
// Check a date string and turn it into a Date object.
export function parseDate(text) {
    // Examples of the correct format: 2026-11-29 or 2026-02-15.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
       throw new AppError(ErrorType.VALIDATION,'Use YYYY-MM-DD for dates.');
    }

    // Noon UTC avoids daylight-saving problems when working with dates.
    const date = new Date(text + 'T12:00:00Z');

    if (!Number.isFinite(date.getTime())) {
        throw new AppError(ErrorType.VALIDATION,'That date does not exist.');
    }

    if (date.toISOString().slice(0, 10) !== text) {
        throw new AppError(ErrorType.VALIDATION,'That date does not exist.');
    }

    const year = date.getUTCFullYear();

    if (year < 1900 || year > 2100) {
        throw new AppError(ErrorType.VALIDATION,'Use a year from 1900 through 2100.');
    }

    return date;
}

// Build a date string, adjusting days that do not exist in a month.
export function makeDate(year, month, day) {
    // Passing day zero gives the last day of the previous month.
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const actualDay = Math.min(day, lastDay);
    const date = new Date(Date.UTC(year, month - 1, actualDay, 12));

    return date.toISOString().slice(0, 10);
}

// Move forward or backward a number of days.
export function addDays(text, numberOfDays) {
    const date = parseDate(text);
    date.setUTCDate(date.getUTCDate() + numberOfDays);

    return date.toISOString().slice(0, 10);
}

// Count the days between two dates.
export function daysBetween(first, last) {
    const milliseconds = parseDate(last) - parseDate(first);
    const millisecondsPerDay = 86400000;

    return Math.round(milliseconds / millisecondsPerDay);
}

// Get the final date of the given month.
export function monthEnd(text) {
    const date = parseDate(text);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;

    return makeDate(year, month, 31);
}

// Get the number of days in the given month.
export function daysInMonth(text) {
    const lastDay = parseDate(monthEnd(text));
    return lastDay.getUTCDate();
}

// Turn cents into a dollar amount for display.
export function money(cents) {
    const dollars = cents / 100;

    return dollars.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD'
    });
}
