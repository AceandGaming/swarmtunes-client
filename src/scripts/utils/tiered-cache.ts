import { Database } from "@ts/utils/indexed-db.svelte.ts"

export const CACHE_MARKER_KEY = "swarmtunes-cache-v1"

type CacheRecord<TData> = {
    id: string
    kind: string
    data: TData
    cachedAt: number
    lastAccess: number
    hits: number
}

type MemoryEntry<TModel> = {
    value: TModel
    hits: number
    lastAccess: number
    persisted: boolean
    queued: boolean
}

const TTL_MS = 24 * 60 * 60 * 1000
const MAX_MEMORY_ENTRIES = 300
const MAX_PERSISTED_ENTRIES = 1500
const PRUNE_EVERY = 25

const cacheDb = new Database<CacheRecord<any>>("swarmtunes-metadata-v1")
let writesSincePrune = 0
let prunePromise: Promise<void> | undefined
let pendingRecords: CacheRecord<any>[] = []
let pendingEntries: MemoryEntry<any>[] = []
let persistTimer: ReturnType<typeof setTimeout> | undefined

function HasPersistentCache() {
    try {
        return typeof localStorage !== "undefined" && localStorage.getItem(CACHE_MARKER_KEY) === "1"
    } catch {
        return false
    }
}

function MarkPersistentCache() {
    try {
        localStorage.setItem(CACHE_MARKER_KEY, "1")
    } catch {
        // Storage may be unavailable in private mode.
    }
}

function FlushPendingRecords() {
    persistTimer = undefined
    const records = pendingRecords
    const entries = pendingEntries
    pendingRecords = []
    pendingEntries = []
    if (records.length === 0) {
        return
    }

    void (async () => {
        try {
            await cacheDb.WaitForOpen()
            await cacheDb.Put(...records)
            for (const entry of entries) {
                entry.persisted = true
                entry.queued = false
            }
            MarkPersistentCache()
            writesSincePrune += records.length
            if (writesSincePrune >= PRUNE_EVERY) {
                writesSincePrune = 0
                setTimeout(() => void PrunePersistentCache(), 200)
            }
        } catch {
            // Best-effort: ignore quota/private-mode failures.
            for (const entry of entries) {
                entry.queued = false
            }
        }
    })()
}

function QueueRecord(record: CacheRecord<any>, entry: MemoryEntry<any>) {
    if (entry.persisted || entry.queued) {
        return
    }
    entry.queued = true
    pendingRecords.push(record)
    pendingEntries.push(entry)
    if (persistTimer === undefined) {
        // Delay persistence past the initial render/first-cover critical path.
        persistTimer = setTimeout(FlushPendingRecords, 200)
    }
}

function PrunePersistentCache() {
    if (prunePromise) {
        return
    }

    prunePromise = (async () => {
        try {
            const records = await cacheDb.GetAll()
            const now = Date.now()
            const expired = records.filter(record => now - record.cachedAt > TTL_MS)
            const live = records.filter(record => now - record.cachedAt <= TTL_MS)
            const excess = live.length - MAX_PERSISTED_ENTRIES
            const oldest =
                excess > 0
                    ? live
                          .sort((a, b) => a.hits - b.hits || a.lastAccess - b.lastAccess)
                          .slice(0, excess)
                    : []
            const remove = [...expired, ...oldest].map(record => record.id)
            if (remove.length > 0) {
                await cacheDb.Delete(...remove)
            }
        } catch {
            // Persistent caching is best-effort; failures must not break loading.
        } finally {
            prunePromise = undefined
        }
    })()

    return prunePromise
}

export type TieredCache<TModel> = {
    Get(id: string): TModel | undefined
    GetMany(ids: string[]): TModel[]
    Set(id: string, value: TModel): TModel
    LoadMany(ids: string[]): Promise<Map<string, TModel>>
}

export function CreateTieredCache<TModel, TData>(
    kind: string,
    toData: (model: TModel) => TData,
    fromData: (data: TData) => TModel
): TieredCache<TModel> {
    const memory = new Map<string, MemoryEntry<TModel>>()

    const key = (id: string) => `${kind}:${id}`

    function trimMemory() {
        while (memory.size > MAX_MEMORY_ENTRIES) {
            const oldest = memory.keys().next().value
            if (oldest === undefined) {
                break
            }
            memory.delete(oldest)
        }
    }

    function persist(id: string, entry: MemoryEntry<TModel>) {
        if (entry.persisted || entry.queued) {
            return
        }
        let data: TData
        try {
            data = toData(entry.value)
        } catch {
            return
        }
        QueueRecord(
            {
                id: key(id),
                kind,
                data,
                cachedAt: Date.now(),
                lastAccess: entry.lastAccess,
                hits: entry.hits
            },
            entry
        )
    }

    const cache: TieredCache<TModel> = {
        Get(id) {
            const entry = memory.get(id)
            if (!entry) {
                return undefined
            }
            entry.hits += 1
            entry.lastAccess = Date.now()
            memory.delete(id)
            memory.set(id, entry)
            if (!entry.persisted) {
                persist(id, entry)
            }
            return entry.value
        },
        GetMany(ids) {
            const result: TModel[] = []
            for (const id of ids) {
                const value = this.Get(id)
                if (value !== undefined) {
                    result.push(value)
                }
            }
            return result
        },
        Set(id, value) {
            memory.delete(id)
            const entry: MemoryEntry<TModel> = {
                value,
                hits: 1,
                lastAccess: Date.now(),
                persisted: false,
                queued: false
            }
            memory.set(id, entry)
            trimMemory()
            persist(id, entry)
            return value
        },
        async LoadMany(ids) {
            const result = new Map<string, TModel>()
            if (ids.length === 0 || !HasPersistentCache()) {
                return result
            }
            const diskIds = ids.filter(id => !memory.has(id))
            if (diskIds.length === 0) {
                return result
            }

            try {
                await cacheDb.WaitForOpen()
                const records = await cacheDb.GetMany(diskIds.map(key))
                const now = Date.now()
                const expired: string[] = []

                for (const record of records) {
                    if (!record || record.kind !== kind) {
                        continue
                    }
                    if (now - record.cachedAt > TTL_MS) {
                        expired.push(record.id)
                        continue
                    }
                    const id = record.id.slice(kind.length + 1)
                    let model: TModel
                    try {
                        model = fromData(record.data)
                    } catch {
                        expired.push(record.id)
                        continue
                    }
                    memory.delete(id)
                    memory.set(id, {
                        value: model,
                        hits: Math.max(record.hits, 1),
                        lastAccess: now,
                        persisted: true,
                        queued: false
                    })
                    result.set(id, model)
                }

                trimMemory()
                if (expired.length > 0) {
                    setTimeout(() => void cacheDb.Delete(...expired).catch(() => {}), 200)
                }
            } catch {
                // Ignore IndexedDB failures and fall back to the network.
            }

            return result
        }
    }

    return cache
}
