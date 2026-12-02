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
        const dto = dtos.find(dto => dto.id === id);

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
        const index = dtos.findIndex(item => item.id === dto.id);
        //Not found error
        if (index === -1) {
            throw new AppError(ErrorType.STORAGE, 'Saved record not found.');
        }
        //replace old one with our new one
        dtos[index] = dto;
        await this.set(type, dtos);
    }
    //addObject
    async add(type, dto)
    {
       const dtos = await this.get(type);
       dtos.push(dto);
       await this.set(type, dtos);
    }

    // add/edit to map - ex map -> {"Transaction",(Name: "Name",Amount: 150,Type: Expense)}
    //for mass loading data into map
    async set(type, data) {
        this.cache.set(type, data);
        await this.storageManager.save(type, data);
    }
    //** -------------------- DELETE DATA FUNCTIONS------------------------- */
    //remove specific id from cache
    async removeById(type, id) {
        const dtos = await this.get(type);
        //filter out id and re-add DTO objects.
        await this.set(type, dtos.filter(dto => dto.id !== id));
    }
    //Only used when cache and storage disagree
    //type is deleted so that it will then reload from storage.
    clearCacheType(type) 
    {
        this.cache.delete(type);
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


    //Load all types into map from storage using SET of types
    async loadAll() 
    {
       for (const type of this.types) 
        {
           //loading from local
           await this.get(type);
        }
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
