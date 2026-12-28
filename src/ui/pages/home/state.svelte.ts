import { GetHomePage } from "@ts/api/pages"
import SongProvider from "@ts/features/song/provider"
import CollectionProvider from "@ts/features/collection/provider"
import type { Song } from "@ts/features/song/model"

let contentPromise: ReturnType<typeof GetHomePage> | undefined
let mashupsPromise: Promise<Song[]> | undefined
let homeData: ReturnType<typeof LoadHome> | undefined

function GetContent() {
    if (contentPromise === undefined) {
        const promise = GetHomePage()
        contentPromise = promise
        void promise.catch(() => {
            if (contentPromise === promise) {
                contentPromise = undefined
            }
        })
    }
    return contentPromise
}

function LoadHome() {
    const collectionsPromise = GetContent().then(content =>
        CollectionProvider.GetBatched(
            [content.setlists, content.discs, content.recentlyPlayed, content.originals],
            true
        )
    )

    const data = {
        setlists: collectionsPromise.then(([setlists]) => setlists),
        discs: collectionsPromise.then(([, discs]) => discs),
        recentlyPlayed: collectionsPromise.then(([, , recentlyPlayed]) => recentlyPlayed),
        originals: collectionsPromise.then(([, , , originals]) => originals)
    }

    void collectionsPromise.catch(() => {
        if (homeData === data) {
            homeData = undefined
        }
    })

    return data
}

export function GetHomeMashups() {
    if (mashupsPromise === undefined) {
        const promise = GetContent()
            .then(content => SongProvider.GetBatched([content.mashups], true))
            .then(([mashups]) => mashups)
        mashupsPromise = promise
        void promise.catch(() => {
            if (mashupsPromise === promise) {
                mashupsPromise = undefined
            }
        })
    }
    return mashupsPromise
}

export function GetHome() {
    homeData ??= LoadHome()
    return homeData
}
