import { Database } from "@ts/utils/indexed-db.svelte.ts"
import { auth } from "@ts/state/auth.svelte.ts"
type Item = {
    id: string
}

const db = new Database<Item>("playlist", true)
db.Open()

export async function GetDownloadedPlaylistIds() {
    if (!auth.user) {
        return []
    }
    await db.WaitForOpen()
    return await db.GetAllIds()
}

export async function DownloadPlaylist(id: string) {
    if (!auth.user) {
        return
    }
    await db.WaitForOpen()
    await db.Put({ id })
}
export async function RemovePlaylist(id: string) {
    if (!auth.user) {
        return
    }
    await db.WaitForOpen()
    await db.Delete(id)
}
export async function PlaylistDownloaded(id: string) {
    if (!auth.user) {
        return false
    }
    await db.WaitForOpen()
    return await db.Has(id)
}
