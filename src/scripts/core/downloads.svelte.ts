import { Sync } from "@ts/features/song/downloads.svelte.ts"
import {
    GetDownloadedPlaylistIds,
    DownloadPlaylist as Download,
    RemovePlaylist as Remove,
    PlaylistDownloaded as Exists
} from "@ts/features/playlist/downloads.ts"
import SongProvider from "@ts/features/song/provider"
import { GetItemsOfPlaylist } from "@ts/api/playlist"
import { HttpError } from "@ts/api/network"
import { auth } from "@ts/state/auth.svelte.ts"
import { untrack } from "svelte"

let syncPromise: Promise<void> | undefined = $state()
const downloading = $derived(syncPromise !== undefined)

$effect.root(() => {
    $effect(() => {
        if (auth.user) {
            untrack(Update)
        }
    })
})

async function Update() {
    if (syncPromise) await syncPromise

    const userId = auth.user?.id
    if (!userId) return

    syncPromise = (async () => {
        const playlistIds = await GetDownloadedPlaylistIds()
        if (auth.user?.id !== userId) {
            return
        }

        const playlists = await Promise.all(
            playlistIds.map(async id => {
                try {
                    return await GetItemsOfPlaylist(id)
                } catch (e) {
                    if (e instanceof HttpError && e.status === 404) {
                        if (auth.user?.id === userId) {
                            await Remove(id)
                        }
                        return []
                    }
                    throw e
                }
            })
        )
        if (auth.user?.id !== userId) {
            return
        }

        const songIds = playlists.flat().map(({ songId }) => songId)
        const songs = await SongProvider.GetMany(songIds)
        if (auth.user?.id !== userId) {
            return
        }

        await Sync(songs)
    })()

    try {
        await syncPromise
    } catch (error) {
        console.error("Failed to sync downloads", error)
    } finally {
        syncPromise = undefined
    }
}

export function Downloading() {
    return downloading
}

export async function AddPlaylist(id: id) {
    await Download(id)
    await Update()
}
export async function RemovePlaylist(id: id) {
    await Remove(id)
    await Update()
}
export async function PlaylistDownloaded(id: id) {
    return await Exists(id)
}
