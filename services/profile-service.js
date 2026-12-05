import { ProfileModel } from '../models/profile-model.js';
import { AppError, ErrorType } from '../app-error.js';
import { readLogin, saveLogin, clearLogin, signInWithGoogle } from './google-sign-in.js';


//NEED TO COMMENT THIS
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';

export class ProfileService 
{
    //cacheManager - included for transfer()
    //storageManager - included for changing storage type (google/local);
     constructor(profileDAO, cacheManager, storageManager, createGoogleStorage) {
        this.profileDAO = profileDAO;
        this.cacheManager = cacheManager;
        this.storageManager = storageManager;
        this.createGoogleStorage = createGoogleStorage;
    }

    // Build a Google storage using the token from the current login
    getGoogleStorage() 
    {
        return this.createGoogleStorage(readLogin().token);
    }

    //attempt to load from cacheManager
    //check if any changes to google profile and make changes
    //save if any changes or new profile
    async loadProfile() {
        const profileData = await this.profileDAO.getProfile();
        let profile = new ProfileModel();
        let change = false;

        //if profile exists
        if (profileData) 
        {
           profile = this.toModel(profileData);
        } 
        //will need to save new profile
        else 
        {
           change = true;
        }

        //reload users name and photo based on what is on their google profile
        if (this.isGoogleUser())
        {
            const googleProfile = await this.getGoogleInfo();
            if (profile.name !== googleProfile.name || profile.photo !== googleProfile.photo) 
            {
                profile.name = googleProfile.name;
                profile.photo = googleProfile.photo;
                change = true;
            }
        }
        //saves changed or new profile to storage
        if (change) 
        {
            await this.profileDAO.saveProfile(profile);
        }
        return profile;
    }
    //just store so html files now what mode you are in
    loginLocal() 
    {
        saveLogin({ mode: 'local' });
    }

    // open the popup then add google and token(with its expiration time) to login info
    //for html files to know mode
    async loginWithGoogle()
    {
        const result = await signInWithGoogle();
        saveLogin({ mode: 'google', token: result.token, expires: result.expires });
    }
    //checks that user is indeed a google user
     isGoogleUser() {
        const login = readLogin();
       
        return login !== null && login.mode === 'google';
    }

    // get signed in users data from google and get photo and name
    async getGoogleInfo() {
        const login = readLogin();
        let response;
        try 
        {
            response = await fetch(USERINFO_URL, 
            {
                headers: { Authorization: 'Bearer ' + login.token }
            });
        } 
        catch (error) 
        {
            throw new AppError(ErrorType.AUTH, 'Could not reach Google.', error);
        }
        if (!response.ok) 
        {
            throw new AppError(ErrorType.AUTH, 'Google denied request(' + response.status + ').');
        }
        const info = await response.json();
        return { name: info.name, photo: info.picture };
    }

    // Local Users only
    async updateProfile(name, photo) {
        //Im starting to think having a boolean in profile
        //to repersent wether a user is a google user or not
        //could be a security risk.
        if (this.isGoogleUser()) 
        {
            throw new AppError(ErrorType.VALIDATION, 'GoogleUser user (somehow) tried updating their profile through profile.html');
        }
        const profile = await this.loadProfile();
        profile.name = name.trim();
        if (photo !== '') {
            profile.photo = photo;
        }
        await this.profileDAO.saveProfile(profile);
        return profile;
    }

    // Google only. The page goes to login.html afterward.
    signOut() 
    {
        if (!this.isGoogleUser()) {
            throw new AppError(ErrorType.VALIDATION, 'How the heck did a non-google user use "sign out" ');
        }
        clearLogin();
    }

    // tell cache to wipe - For resetting data not transfer
    async wipeAll() {
        //backup profile
        const profile = await this.loadProfile();
        await this.cacheManager.clearAll();
        //re-add
        await this.profileDAO.saveProfile(profile);
    }

    // Copies local data to a new Google account. Returns false if the account already has data.
    //NOTE: I dont check for existing data, and just overwrite it
     async transfer() {
        const googleStorage = this.getGoogleStorage();
        // load every type from local into the cache
        await this.cacheManager.loadAll();
        // switch to Google, then save the whole cache there
        this.storageManager.setStorage(googleStorage);
        await this.cacheManager.saveAll();
    }

    // Has the user finished first-time setup?
    // Reads the saved profile only (no Google request), since this runs on every page load.
    async isSetupComplete()
    {
        const profileData = await this.profileDAO.getProfile();
        return Boolean(profileData && profileData.setupComplete);
    }

    // Mark first-time setup as finished.
    async completeSetup()
    {
        const profileData = await this.profileDAO.getProfile();
        let profile = new ProfileModel();
        if (profileData)
        {
            profile = this.toModel(profileData);
        }
        profile.setupComplete = true;
        await this.profileDAO.saveProfile(profile);
    }

    // The recurring income the budgets were last calculated from.
    // Reads the saved profile only (no Google request), since this runs on every page load.
    async getLastBudgetIncome()
    {
        const profileData = await this.profileDAO.getProfile();
        if (!profileData)
        {
            return undefined;
        }
        return profileData.lastBudgetIncome;
    }

    // Remember the recurring income the budgets were just calculated from.
    async setLastBudgetIncome(income)
    {
        const profileData = await this.profileDAO.getProfile();
        let profile = new ProfileModel();
        if (profileData)
        {
            profile = this.toModel(profileData);
        }
        profile.lastBudgetIncome = income;
        await this.profileDAO.saveProfile(profile);
    }

    toModel(dto)
    {
        return new ProfileModel(dto.name, dto.photo, dto.setupComplete, dto.lastBudgetIncome);
    }
}