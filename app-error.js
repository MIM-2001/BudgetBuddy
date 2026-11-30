// APP ERROR: The error type from the design document.
// Models throw VALIDATION, Storage classes and DAOs throw STORAGE,
// and sign-in throws AUTH. ErrorManager can read `type` to pick a message.

export const ErrorType = Object.freeze({
    VALIDATION: 'VALIDATION',
    STORAGE: 'STORAGE',
    AUTH: 'AUTH'
});

export class AppError extends Error {
    constructor(type, message, cause = null) {
        super(message);
        this.name = 'AppError';
        this.type = type;
        if (cause) {
            this.cause = cause;
        }
    }
}
