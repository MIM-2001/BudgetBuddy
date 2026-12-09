import { AppError, ErrorType } from '../app-error.js';
//Local repo that stores DTO of objects and requests data from google/local storage.

//Async for network request - waits for response
//export - can be imported into another file
 //await - wait until data is returned
//const used when data pulled should not be modified itself.
export class CacheManager {
    constructor(storageManager) 
    {
        //The local repo is this map. It takes the format {type, DTO(objects variables)}
        this.cache = new Map();
        //hold Types of objects map uses
        this.types = new Set();

        this.storageManager = storageManager;
    }
    //add objectType to set. this tells cacheManager what types exist
    register(type) 
    {
       this.types.add(type);
    }
    //** -------------------- GET DATA FUNCTIONS------------------------- */
    //get all of one object type ex "transactions"
    async get(type) {
        //cacheManager doesnt have this type -> go pull from storageManager
        if (!this.cache.has(type)) {
           
            this.cache.set(type, await this.storageManager.load(type));
        }
        return this.cache.get(type);
    }

    //pull all of type then get the one with the id you want.
    async getById(type, id) {
        const dtos = await this.get(type);

        //look through the list for the entry with this id
        let dto = null;
        for (const item of dtos) {
            if (item.id === id) {
                dto = item;
                break;
            }
        }

        //null throw STORAGE ERROR
        if (!dto) {
            throw new AppError(ErrorType.STORAGE, 'Saved record not found.');
        }
        return dto;
    }
    //** -------------------- EDIT/ADD DATA FUNCTIONS------------------------- */
    //for editing specific entry
     async replaceById(type, dto) {
        const dtos = await this.get(type);

        //find where the entry with this id is in the list (-1 = not there)
        let index = -1;
        for (let i = 0; i < dtos.length; i++) {
            if (dtos[i].id === dto.id) {
                index = i;
                break;
            }
        }
        //Not found error
        if (index === -1) {
            throw new AppError(ErrorType.STORAGE, 'Saved record not found.');
        }
        //replace old one with our new one (in a copy, so the cache
        //only changes after storage has saved it)
        const updated = dtos.slice();
        updated[index] = dto;
        await this.set(type, updated);
    }
    //addObject (to a copy, so the cache only changes after storage has saved it)
    async add(type, dto)
    {
       const dtos = await this.get(type);
       await this.set(type, [...dtos, dto]);
    }

    // add/edit to map - ex map -> {"Transaction",(Name: "Name",Amount: 150,Type: Expense)}
    //for mass loading data into map
    //Saves to storage FIRST. If storage throws a StorageError, the cache is left
    //unchanged, so nothing counts as saved (matches the Save Transaction diagram).
    async set(type, data) 
    {
        await this.storageManager.save(type, data);
        this.cache.set(type, data);
    }
    //** -------------------- DELETE DATA FUNCTIONS------------------------- */
    //remove specific id from cache
    async removeById(type, id) 
    {
        const dtos = await this.get(type);
        //keep every entry except the one with this id, then re-add DTO objects.
        const remaining = [];
        for (const item of dtos) 
        {
            if (item.id !== id) 
            {
                remaining.push(item);
            }
        }
        await this.set(type, remaining);
    }

    //Sets every Type's data in Storage to be blank.
    async clearAll() 
    {
        for (const type of this.types) 
        {
           await this.set(type, []);
        }
    }
    //** -------------------- TRANSFER DATA FUNCTIONS------------------------- */
    //                        NOTE: These are for transfering Data
    //                        From Local to Google
    //** -------------------- ------------------------------------------------ */


    //Load several types into the map at the same time.
    //Each type still waits for its own download, but the types don't wait
    //for each other, so with Google Drive it's one wait instead of one per type.
    async loadTypes(types) 
    {
        const loads = [];
        for (const type of types) 
        {
            loads.push(this.get(type));
        }
        await Promise.all(loads);
    }

    //Load all types into map from storage using SET of types
    async loadAll() 
    {
        await this.loadTypes(this.types);
    }
    //Save all data in map to storage
    async saveAll() 
    {
       for (const type of this.types) 
        {
           await this.storageManager.save(type, await this.get(type));
        }
    }    
}
