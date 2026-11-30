//<<INTERFACE>> - for storage 
// JavaScript has no interface keyword so instead 
// we use this as a parent with overridden methods.

// methods are replaced by LocalStorage and GoogleDriveStorage.
//
//Async for network request - waits for response
// LocalStorage is instant
// Google is not




export class Storage 
{
    // Save list of entire type. ex Transaction (Name: "Name",Amount: 150,Type: Expense)
    async save(type, data)
    {
       
    }

    //returns DTO's from storage
    async load(type) {
    }
}
