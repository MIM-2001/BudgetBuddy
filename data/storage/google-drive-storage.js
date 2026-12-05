import { Storage } from './storage.js';
import { AppError, ErrorType } from '../../app-error.js';

// search for a file, download it, create an empty file
const DRIVE_URL = 'https://www.googleapis.com/drive/v3/files';
// put contents into a file
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

//One JSON file per type, so only that type gets pulled.
//Created after user signs in and we get a token.
export class GoogleDriveStorage extends Storage 
{
    //getAccessToken -> a function that gives us the user's current Google token
    constructor(getAccessToken) 
    {
        super();
        this.getAccessToken = getAccessToken;
    }

    async save(type, data) {
        //returns ID or null
        let id = await this.findFileId(type);

        // First save of this type -> create an empty file inside appDataFolder
        if (!id) {
            //POST -> make a new file
            //body -> filename and where its stored
            const response = await this.request(DRIVE_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: type + '.json', parents: ['appDataFolder'] })
            });
            //Drive's reply with new Id
            id = (await response.json()).id;
        }

        // Put the list of DTO's in the file
        //?uploadType=media -> new content to put in file
        //method: 'PATCH' -> change existing data
        await this.request(UPLOAD_URL + '/' + id + '?uploadType=media', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
    }

    async load(type) {
        //get ID for type from google drive if it exists
        const id = await this.findFileId(type);

        // Not in there -> return blank
        if (!id) {
            return [];
        }

        //?alt=media -> give us the files content
        const response = await this.request(DRIVE_URL + '/' + id + '?alt=media');
        //return file content
        return await response.json();
    }

    // Find the Drive file id by name. Returns null if it was never saved.
    async findFileId(type) {
        //spaces=appDataFolder -> only look in this app's hidden folder
        //encodeURIComponent -> makes the search text safe to put in a web address
        const query = encodeURIComponent("name='" + type + ".json'");
        const response = await this.request(DRIVE_URL + '?spaces=appDataFolder&q=' + query);
        const files = (await response.json()).files;

        if (files.length === 0) {
            return null;
        }
        return files[0].id;
    }

    // Send request to Drive with the access token
    async request(url, options = {}) {
        let response;
        try
        {
            //get access token this(storage) was constructed with
            const token = await this.getAccessToken();
             //Headers -> header with our request token to be sent to drive
            const headers = { Authorization: 'Bearer ' + token, ...options.headers };
            //send the request
            response = await fetch(url, { ...options, headers: headers });
        } 
        catch (error)
        {
            //request wasnt sent
            throw new AppError(ErrorType.STORAGE, 'Could not reach Google Drive.', error);
        }

        //Drive refused our request
        if (!response.ok) 
        {
            let details = '';
            try
            {
                const body = await response.json();
                details = body.error?.message ?? '';
            }
            catch
            {
                // Some error responses do not contain JSON.
            }
            // Add Drive's reason to the message if it gave one.
            let message = 'Google Drive refused the request (' + response.status + ')';
            if (details)
            {
                message = message + ': ' + details;
            }
            else
            {
                message = message + '.';
            }
            throw new AppError(ErrorType.STORAGE, message);
        }
        return response;
    }

}