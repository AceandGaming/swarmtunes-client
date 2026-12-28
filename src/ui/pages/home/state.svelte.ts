import { GetHomePage } from "@ts/api/pages"
import SongProvider from "@ts/features/song/provider"
import CollectionProvider from "@ts/features/collection/provider"
import type { Song } from "@ts/features/song/model"

let contentPromise: ReturnType<typeof GetHomePage> | undefined
let mashupsPromise: Promise<Song[]> | undefined

function GetContent() {
    contentPromise ??= GetHomePage()
    return contentPromise
}

function LoadHome() {
    const collectionsPromise = GetContent().then(content =>
        CollectionProvider.GetBatched(
            [content.setlists, content.discs, content.recentlyPlayed, content.originals],
            true
        )
    )

    return {
        setlists: collectionsPromise.then(([setlists]) => setlists),
        discs: collectionsPromise.then(([, discs]) => discs),
        recentlyPlayed: collectionsPromise.then(([, , recentlyPlayed]) => recentlyPlayed),
        originals: collectionsPromise.then(([, , , originals]) => originals)
    }
}

export function GetHomeMashups() {
    mashupsPromise ??= GetContent()
        .then(content => SongProvider.GetBatched([content.mashups], true))
        .then(([mashups]) => mashups)
    return mashupsPromise
}

let homeData: ReturnType<typeof LoadHome> | undefined

export function GetHome() {
    homeData ??= LoadHome()
    return homeData
}
