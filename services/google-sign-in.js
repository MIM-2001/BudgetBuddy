
import { AppError, ErrorType } from '../app-error.js';


//key for our app in session storage
const LOGIN_KEY = 'BudgetBuddyLogin';
//App ID for Google login
//TODO: AAHAHA GET A CLIENT ID FROM GOOGLE
const CLIENT_ID = '221976850994-r99lai97tsatoqk2qvn7mlm75md7j4j9.apps.googleusercontent.com';
//permission to read/write and getting user info
const SCOPES = 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.profile';

//get the active token/login info our app is using
export function readLogin() 
{
    //get current google login
    const text = sessionStorage.getItem(LOGIN_KEY);
    //no login
    if (text === null) 
    {
        return null;
    }
    const login = JSON.parse(text);
    //Google token expired -> go remove the key
    if (login.mode === 'google' && Date.now() > login.expires)
    {
        sessionStorage.removeItem(LOGIN_KEY);
        return null;
    }
    return login;
}

//save login info from google to session storage
export function saveLogin(login) 
{
    sessionStorage.setItem(LOGIN_KEY, JSON.stringify(login));
}
//clear login from session storage
export function clearLogin() 
{
    sessionStorage.removeItem(LOGIN_KEY);
}

//Google popup for logging in.
//
export function signInWithGoogle() 
{
    //Promise is returned after the user uses the google popup
    //resolve -> success
    //reject -> error
    return new Promise((resolve, reject) => 
    {
        //prepare for sign in with our apps id and what permissions we want
        const client = google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            //what google does after sign in finishes
            //Error -> tell us it failed
            //Resolve -> WE DID IT. we get token and the expiration time.
            callback: (response) => 
            {
                if (response.error) 
                {
                    reject(new AppError(ErrorType.AUTH, 'Google sign-in failed'));
                    return;
                }
                resolve(
                {
                    token: response.access_token,
                    expires: Date.now() + response.expires_in * 1000
                });
            },
             // Error for when popup is closed
            error_callback: () => 
            {
                reject(new AppError(ErrorType.AUTH, 'Google sign-in was closed'));
            }
        });
        //opens google popup with the request that we made above 
        //with the sucess and fail conditions
        client.requestAccessToken();
    });
}