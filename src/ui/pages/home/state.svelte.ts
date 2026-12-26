import { GetHomePage } from "@ts/api/pages"
import SongProvider from "@ts/features/song/provider"
import CollectionProvider from "@ts/features/collection/provider"

export function GetHome() {
    const contentPromise = GetHomePage()

    const collectionsPromise = contentPromise.then(content =>
        CollectionProvider.GetBatched(
            [content.setlists, content.discs, content.recentlyPlayed, content.originals],
            true
        )
    )

    const songsPromise = contentPromise.then(content =>
        SongProvider.GetBatched([content.mashups], true)
    )

    return {
        setlists: collectionsPromise.then(([setlists]) => setlists),
        discs: collectionsPromise.then(([, discs]) => discs),
        recentlyPlayed: collectionsPromise.then(([, , recentlyPlayed]) => recentlyPlayed),

        originals: collectionsPromise.then(([, , , originals]) => originals),
        mashups: songsPromise.then(([mashups]) => mashups)
    }
}