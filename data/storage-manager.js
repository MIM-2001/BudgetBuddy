// STORAGE MANAGER: Hands saving and loading to whichever Storage is chosen.

export class StorageManager {
    constructor(storage = null) {
        this.storage = storage;
    }

    setStorage(storage) {
        this.storage = storage;
    }

    async save(type, data) {
        await this.storage.save(type, data);
    }

    async load(type) {
        return await this.storage.load(type);
    }
}
