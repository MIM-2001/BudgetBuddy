// MODEL: One challenge recommendation generated from recent spending.
// This app recommends lowering flexible budgets; it does not run competitions.
export class ChallengeModel {
    constructor(details) {
        this.key = details.key;
        this.categoryId = details.categoryId;
        this.current = details.current;
        this.recommended = details.recommended;
        this.spent = details.spent;
    }

}
