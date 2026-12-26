import { Song } from "@ts/features/song/model"
import { Database } from "@ts/utils/indexed-db.svelte.ts"
import { GetSongAudioUrl as NetworkAudioUrl } from "@ts/api/song"
import { SvelteSet } from "svelte/reactivity"
import { auth } from "@ts/state/auth.svelte.ts"
import Toasts from "@ui/toasts/state.svelte.ts"

type Item = {
    id: string
    song: Song
    audio: Blob
}

type DownloadRef = {
    id: string
}

// Shared between all users - songs are not personal data, only the list of
// downloaded songs is.
const sharedDb = new Database<Item>("songs")
const personalDb = new Database<DownloadRef>("song-downloads", true)

const downloadedSongs = new SvelteSet<string>([])

sharedDb.Open()
personalDb.Open()

$effect.root(() => {
    $effect(() => {
        if (!auth.initialized) {
            return
        }

        const userId = auth.user?.id
        if (!userId) {
            downloadedSongs.clear()
            return
        }

        async function update() {
            try {
                await personalDb.WaitForOpen()
                const ids = await personalDb.GetAllIds()
                if (auth.user?.id !== userId) {
                    return
                }

                downloadedSongs.clear()
                for (const id of ids) {
                    downloadedSongs.add(id)
                }
            } catch (e) {
                console.error("Failed to load downloaded songs", e)
            }
        }
        update()
    })
})

export function GetDownloads() {
    return downloadedSongs
}

export async function GetSong(id: id): Promise<Song | undefined> {
    await sharedDb.WaitForOpen()

    const item = await sharedDb.Get(id)
    if (!item) {
        return
    }
    return Song.From(item.song)
}
export async function GetSongAudio(id: id): Promise<Blob | undefined> {
    await sharedDb.WaitForOpen()

    const item = await sharedDb.Get(id)
    if (!item) {
        return
    }
    return item.audio
}

export async function GetMany(ids: id[]): Promise<Song[]> {
    await sharedDb.WaitForOpen()

    const items = await sharedDb.GetMany(ids)
    return items.map(item => Song.From(item.song))
}
export async function GetExists(ids: id[]): Promise<string[]> {
    await sharedDb.WaitForOpen()
    const exist = await sharedDb.Exists(ids)
    return exist
}

async function Download(songs: Song[]) {
    if (!auth.user) {
        return
    }
    const userId = auth.user.id

    await Promise.all([sharedDb.WaitForOpen(), personalDb.WaitForOpen()])
    if (auth.user?.id !== userId) {
        return
    }

    const downloadedIds = new Set(await personalDb.GetAllIds())
    if (auth.user?.id !== userId) {
        return
    }
    const missing = songs.filter(
        song => !downloadedIds.has(song.id) && song.audioInfo.type !== "youtube"
    )

    if (missing.length == 0) {
        return
    }

    console.log("Downloading", missing.length, "songs")

    async function download(song: Song) {
        if (!(await sharedDb.Has(song.id))) {
            const response = await fetch(NetworkAudioUrl(song.id), {
                priority: "low"
            })

            if (!response.ok) {
                throw new Error(`Failed to download ${song.id}: ${response.status}`)
            }

            await sharedDb.Put({
                id: song.id,
                song,
                audio: await response.blob()
            })
        }

        if (auth.user?.id !== userId) {
            return
        }

        await personalDb.Put({ id: song.id })
        if (auth.user?.id !== userId) {
            return
        }
        downloadedSongs.add(song.id)
    }

    await Promise.allSettled(missing.map(download))
    if (auth.user?.id === userId) {
        Toasts.Add("Download Complete", "success")
    }
}
async function RemoveSongs(ids: id[], userId: string) {
    if (auth.user?.id !== userId) {
        return
    }
    await personalDb.WaitForOpen()
    if (auth.user?.id !== userId) {
        return
    }

    await personalDb.Delete(...ids)
    if (auth.user?.id !== userId) {
        return
    }

    for (const id of ids) {
        downloadedSongs.delete(id)
    }
}

export async function Sync(songs: Song[]) {
    if (!auth.user) {
        return
    }
    const userId = auth.user.id

    await Promise.all([sharedDb.WaitForOpen(), personalDb.WaitForOpen()])
    if (auth.user?.id !== userId) {
        return
    }

    console.log("Syncing", songs.length, "songs")
    const desiredIds = new SvelteSet(
        songs.filter(song => song.audioInfo.type !== "youtube").map(song => song.id)
    )

    const existing = await personalDb.GetAllIds()
    if (auth.user?.id !== userId) {
        return
    }
    console.log("Existing", existing.length)
    await Download(songs)
    if (auth.user?.id !== userId) {
        return
    }

    const toRemove = existing.filter(id => !desiredIds.has(id))
    console.log("Removing", toRemove.length)
    if (toRemove.length > 0) {
        await RemoveSongs(toRemove, userId)
    }
}
