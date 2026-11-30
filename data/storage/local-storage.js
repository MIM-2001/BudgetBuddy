import { Storage } from './storage.js';
import { AppError, ErrorType } from '../../app-error.js';

//Async for network request - waits for response

//data stored by type
//-----where type comes from.
//each dao calls type as a string for what object it processes
export class LocalStorage extends Storage 
{
    //save to json with type as key, and variables as data
    async save(type, data)
    {
        try
        {
           localStorage.setItem(type, JSON.stringify(data));
        } 
        catch (error) 
        {
           throw new AppError(ErrorType.STORAGE, 'Could not save ' + type + ' on this device.', error);
        }
    }

    async load(type) 
    {
        //attempt to load every item based on key
        try 
        {
            const json = localStorage.getItem(type);
            //if null return nothing.
            if (json === null) 
            {
                return [];
            }
            //return just data, key uneeded because caller knows what type they asked for
            return JSON.parse(json);
        } 
        catch (error) 
        {
            throw new AppError(ErrorType.STORAGE, 'Could not read ' + type + ' from this device.', error);
        }
    }
}
