
export class ProfileModel {
    //defaults to profile being blank. Every new Profile needs to complete setup
    constructor(name = '', photo = '', setupComplete = false) 
    {
        this.name = name
        this.photo = photo
        this.setupComplete = setupComplete;
    }

    
}