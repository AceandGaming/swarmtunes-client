import { Collection, type CollectionDict } from "@ts/features/collection/model"
import { CreateTieredCache } from "@ts/utils/tiered-cache"

const cache = CreateTieredCache<Collection, CollectionDict>(
    "collection",
    collection => collection.ToDict(),
    dict => Collection.FromDict(dict)
)

export default cache
