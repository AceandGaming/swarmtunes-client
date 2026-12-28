import { GetHomePage } from "@ts/api/pages"
import SongProvider from "@ts/features/song/provider"
import CollectionProvider from "@ts/features/collection/provider"
import { Collection } from "@ts/features/collection/model"
import { Song } from "@ts/features/song/model"
import CollectionCache from "@ts/features/collection/cache"
import SongCache from "@ts/features/song/cache"

function HydrateCollections(items: any[]): Collection[] {
    const collections = items.map(Collection.FromDict)
    for (const collection of collections) {
        CollectionCache.Set(collection.id, collection)
    }
    return collections
}

function HydrateSongs(items: any[]): Song[] {
    const songs = items.map(Song.FromDict)
    for (const song of songs) {
        SongCache.Set(song.id, song)
    }
    return songs
}

export type HomeSyncData = {
    setlists: Collection[]
    discs: Collection[]
    recentlyPlayed: Collection[]
    originals: Collection[]
    mashups: Song[]
}

let syncHome: HomeSyncData | undefined

export function GetHomeSync(): HomeSyncData | undefined {
    if (syncHome) {
        return syncHome
    }

    const content =
        typeof window !== "undefined" ? window.__swarmtunesPrefetch?.homeData : undefined
    if (!content?.hydrated) {
        return undefined
    }

    syncHome = {
        setlists: HydrateCollections(content.setlists),
        discs: HydrateCollections(content.discs),
        recentlyPlayed: HydrateCollections(content.recentlyPlayed),
        originals: HydrateCollections(content.originals),
        mashups: HydrateSongs(content.mashups)
    }
    return syncHome
}

function IsHydrated(content: Awaited<ReturnType<typeof GetHomePage>>) {
    if (content.hydrated) {
        return true
    }
    return [
        content.setlists,
        content.discs,
        content.recentlyPlayed,
        content.originals,
        content.mashups
    ].some(items => items.length > 0 && typeof items[0] === "object")
}

function LoadHome() {
    const sync = GetHomeSync()
    if (sync) {
        return {
            setlists: Promise.resolve(sync.setlists),
            discs: Promise.resolve(sync.discs),
            recentlyPlayed: Promise.resolve(sync.recentlyPlayed),
            originals: Promise.resolve(sync.originals),
            mashups: Promise.resolve(sync.mashups)
        }
    }

    const contentPromise = GetHomePage()

    const hydratedPromise = contentPromise.then(content => {
        if (!IsHydrated(content)) {
            return undefined
        }

        const data = {
            setlists: HydrateCollections(content.setlists),
            discs: HydrateCollections(content.discs),
            recentlyPlayed: HydrateCollections(content.recentlyPlayed),
            originals: HydrateCollections(content.originals),
            mashups: HydrateSongs(content.mashups)
        }
        syncHome = data
        return data
    })

    const collectionsPromise = contentPromise.then(content => {
        if (IsHydrated(content)) {
            return undefined
        }
        return CollectionProvider.GetBatched(
            [
                content.setlists as id[],
                content.discs as id[],
                content.recentlyPlayed as id[],
                content.originals as id[]
            ],
            true
        )
    })

    const songsPromise = contentPromise.then(content => {
        if (IsHydrated(content)) {
            return undefined
        }
        return SongProvider.GetBatched([content.mashups as id[]], true)
    })

    return {
        setlists: hydratedPromise.then(async data => {
            if (data) return data.setlists
            const collections = await collectionsPromise
            return collections![0]
        }),
        discs: hydratedPromise.then(async data => {
            if (data) return data.discs
            const collections = await collectionsPromise
            return collections![1]
        }),
        recentlyPlayed: hydratedPromise.then(async data => {
            if (data) return data.recentlyPlayed
            const collections = await collectionsPromise
            return collections![2]
        }),
        originals: hydratedPromise.then(async data => {
            if (data) return data.originals
            const collections = await collectionsPromise
            return collections![3]
        }),
        mashups: hydratedPromise.then(async data => {
            if (data) return data.mashups
            const songs = await songsPromise
            return songs![0]
        })
    }
}

let homeData: ReturnType<typeof LoadHome> | undefined

export function GetHome() {
    homeData ??= LoadHome()
    return homeData
}

export function PrefetchHome() {
    const page = window.location.pathname.split("/")[1]
    if (["library", "settings", "about", "setlists", "mediaview"].includes(page)) {
        return
    }
    GetHome()
}
