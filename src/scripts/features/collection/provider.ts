import { Collection } from "@ts/features/collection/model"
import CollectionCache from "@ts/features/collection/cache"
import { GetCollection, GetCollections } from "@ts/api/collection"

export default class CollectionProvider {
    public static async Get(id: id): Promise<Collection> {
        let collection = CollectionCache.Get(id)
        if (collection) {
            return collection
        }

        const cached = await CollectionCache.LoadMany([id])
        collection = cached.get(id)
        if (collection) {
            return collection
        }

        collection = await GetCollection(id)
        CollectionCache.Set(id, collection)
        return collection
    }
    public static async GetMany(ids: id[], retainOrder = false): Promise<Collection[]> {
        const collections = CollectionCache.GetMany(ids)
        const storedIds = new Set(collections.map(collection => collection.id))

        const missingMemory = ids.filter(id => !storedIds.has(id))
        if (missingMemory.length > 0) {
            const cached = await CollectionCache.LoadMany(missingMemory)
            for (const collection of cached.values()) {
                if (!storedIds.has(collection.id)) {
                    collections.push(collection)
                    storedIds.add(collection.id)
                }
            }
        }

        const missing = ids.filter(id => !storedIds.has(id))
        if (missing.length > 0) {
            const newCollections = await GetCollections(missing)
            for (const collection of newCollections) {
                CollectionCache.Set(collection.id, collection)
                collections.push(collection)
            }
        }

        if (retainOrder) {
            const order = new Map(ids.map((id, index) => [id, index]))
            return collections.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
        }

        return collections
    }
    public static async GetBatched(
        batches: id[][],
        retainCollectionOrder = false
    ): Promise<Collection[][]> {
        const merged = batches.flat()

        const songs = await this.GetMany(merged, retainCollectionOrder)
        const lookup = new Map(songs.map(song => [song.id, song]))

        const result = batches.map(batch =>
            batch.map(id => lookup.get(id)).filter((song): song is Collection => song !== undefined)
        )

        return result
    }
}
