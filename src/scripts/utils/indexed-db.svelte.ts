import { auth } from "@ts/state/auth.svelte.ts"
import { SvelteSet } from "svelte/reactivity"

const personalDBs = new SvelteSet<Database<any>>()

$effect.root(() => {
    $effect(() => {
        if (!auth.initialized) {
            return
        }

        const userId = auth.user?.id
        for (const db of personalDBs) {
            db.HandleUserChange(userId)
        }
    })
})

function OpenIndexedDatabase(name: string, storeName: string): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(name, 1)

        req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(storeName)) {
                req.result.createObjectStore(storeName, { keyPath: "id" })
            }
        }

        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    })
}

export class Database<T extends { id: string }> {
    public get opened() {
        return !!this.db
    }

    private db?: IDBDatabase
    private storeName = "contents"
    private readonly personal: boolean
    private userId?: string
    private sharedOpen?: Promise<void>
    private userOpen?: Promise<void>
    private generation = 0

    constructor(
        private readonly name: string,
        personal: boolean = false
    ) {
        this.personal = personal
        if (personal) {
            personalDBs.add(this)
        }
    }

    public HandleUserChange(userId?: string) {
        if (!this.personal) {
            return
        }

        if (!userId) {
            this.Reset(undefined)
            return
        }

        this.EnsureUserOpen(userId).catch((e: unknown) => {
            console.error(`Failed to open personal database ${this.name}`, e)
        })
    }

    public async Open() {
        if (!this.personal) {
            await this.EnsureSharedOpen()
            return
        }

        const userId = auth.user?.id
        if (!userId) {
            return
        }

        await this.EnsureUserOpen(userId)
    }

    public Close() {
        if (this.personal) {
            this.Reset(undefined)
            return
        }

        this.db?.close()
        this.db = undefined
        this.sharedOpen = undefined
    }

    public async WaitForOpen() {
        if (!this.personal) {
            await this.EnsureSharedOpen()
            return
        }

        while (true) {
            const userId = auth.user?.id
            if (!userId) {
                throw new Error("Personal database requires a logged in user")
            }

            await this.EnsureUserOpen(userId)

            if (auth.user?.id === userId && this.userId === userId && this.db) {
                return
            }
        }
    }

    private DatabaseName(userId: string) {
        return `user:${userId}:${this.name}`
    }

    private Reset(userId?: string) {
        this.generation++
        this.userId = userId
        this.userOpen = undefined
        if (this.db) {
            this.db.close()
            this.db = undefined
        }
    }

    private async EnsureSharedOpen() {
        if (this.db) {
            return
        }

        if (!this.sharedOpen) {
            const promise = OpenIndexedDatabase(this.name, this.storeName).then(db => {
                this.db = db
            })
            this.sharedOpen = promise
            promise.then(
                () => {
                    if (this.sharedOpen === promise) {
                        this.sharedOpen = undefined
                    }
                },
                () => {
                    if (this.sharedOpen === promise) {
                        this.sharedOpen = undefined
                    }
                }
            )
        }

        await this.sharedOpen
    }

    private async EnsureUserOpen(userId: string): Promise<void> {
        if (auth.user?.id !== userId) {
            return
        }

        if (this.userId !== userId) {
            this.Reset(userId)
        }

        if (this.db) {
            return
        }

        if (!this.userOpen) {
            const generation = this.generation
            const promise = (async () => {
                const db = await OpenIndexedDatabase(this.DatabaseName(userId), this.storeName)

                if (generation !== this.generation || this.userId !== userId) {
                    db.close()
                    return
                }

                this.db = db
            })()
            this.userOpen = promise
            promise.then(
                () => {
                    if (this.userOpen === promise) {
                        this.userOpen = undefined
                    }
                },
                () => {
                    if (this.userOpen === promise) {
                        this.userOpen = undefined
                    }
                }
            )
        }

        await this.userOpen

        if (!this.db) {
            const currentUserId = auth.user?.id
            if (!currentUserId) {
                throw new Error("Personal database requires a logged in user")
            }
            if (this.userId !== currentUserId) {
                return this.EnsureUserOpen(currentUserId)
            }
            throw new Error(`Failed to open database ${this.name}`)
        }
    }

    private RequireDb() {
        if (!this.db) {
            throw new Error("Database not opened")
        }
        return this.db
    }

    public async GetMany(ids: string[]): Promise<T[]> {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readonly")
        const store = tx.objectStore(this.storeName)

        function get(id: string) {
            return new Promise<T | undefined>((resolve, reject) => {
                const req = store.get(id)
                req.onsuccess = () => resolve(req.result)
                req.onerror = () => reject(req.error)
            })
        }

        return (await Promise.all(ids.map(get))).filter(item => item !== undefined)
    }
    public async Get(id: string): Promise<T | undefined> {
        return (await this.GetMany([id]))[0]
    }
    public async GetAll(): Promise<T[]> {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readonly")
        const store = tx.objectStore(this.storeName)

        return await new Promise((resolve, reject) => {
            const req = store.getAll()
            req.onsuccess = () => resolve(req.result)
            req.onerror = () => reject(req.error)
        })
    }
    public async GetAllIds(): Promise<string[]> {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readonly")
        const store = tx.objectStore(this.storeName)

        return await new Promise((resolve, reject) => {
            const req = store.getAllKeys()
            req.onsuccess = () => resolve(req.result as string[])
            req.onerror = () => reject(req.error)
        })
    }

    public async Exists(ids: string[]): Promise<string[]> {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readonly")
        const store = tx.objectStore(this.storeName)

        function exists(id: string) {
            return new Promise<boolean>((resolve, reject) => {
                const req = store.count(id)
                req.onsuccess = () => resolve(req.result > 0)
                req.onerror = () => reject(req.error)
            })
        }

        const checks = await Promise.all(ids.map(async id => ({ id, exists: await exists(id) })))
        return checks.filter(check => check.exists).map(check => check.id)
    }
    public async Has(id: string): Promise<boolean> {
        return (await this.Exists([id])).length > 0
    }

    public async Put(...items: T[]) {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readwrite")
        const store = tx.objectStore(this.storeName)

        function put(item: T) {
            return new Promise<void>((resolve, reject) => {
                const req = store.put(item)
                req.onsuccess = () => resolve()
                req.onerror = () => reject(req.error)
            })
        }

        await Promise.allSettled(items.map(put))
    }

    public async Delete(...ids: string[]) {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readwrite")
        const store = tx.objectStore(this.storeName)

        function del(id: string) {
            return new Promise<void>((resolve, reject) => {
                const req = store.delete(id)
                req.onsuccess = () => resolve()
                req.onerror = () => reject(req.error)
            })
        }

        await Promise.allSettled(ids.map(del))
    }

    public async ClearContents() {
        const db = this.RequireDb()
        const tx = db.transaction([this.storeName], "readwrite")
        const store = tx.objectStore(this.storeName)

        await new Promise<void>((resolve, reject) => {
            const req = store.clear()
            req.onsuccess = () => resolve()
            req.onerror = () => reject(req.error)
        })
    }
}
