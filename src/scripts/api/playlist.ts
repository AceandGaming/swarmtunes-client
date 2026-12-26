import { Playlist } from "@ts/features/playlist/model"
import { Get, Post, Patch, Delete, Put } from "./network"

export async function GetPlaylist(id: id): Promise<Playlist> {
    const json = await Get(`/playlists/${id}`, { auth: true })
    return Playlist.FromDict(json)
}
export async function GetPlaylists(ids?: id[]): Promise<Playlist[]> {
    if (ids === undefined) {
        const json = await Get(`/playlists/`, { auth: true })
        return json.map(Playlist.FromDict)
    }

    const params = new URLSearchParams()

    for (const id of ids) {
        params.append("id", id)
    }

    const json = await Get(`/playlists?${params.toString()}`, { auth: true })
    return json.map(Playlist.FromDict)
}

export async function GetItemsOfPlaylist(id: id): Promise<{ songId: id; dateAdded: string }[]> {
    const json = await Get(`/playlists/${id}/songs`, { auth: true })
    return json
}
export async function SearchItemsOfPlaylist(
    id: id,
    query: string
): Promise<{ songId: id; dateAdded: string }[]> {
    const json = await Get(`/playlists/${id}/search?q=${query}`, { auth: true })
    return json
}

export async function AddSongsToPlaylist(playlistId: id, songIds: id[]) {
    await Post(`/playlists/${playlistId}/songs`, { songIds })
}
export async function RemoveSongsFromPlaylist(playlistId: id, songIds: id[]) {
    await Post(`/playlists/${playlistId}/songs/remove`, { songIds })
}

export async function CreatePlaylist(title: string, songIds?: id[]): Promise<Playlist> {
    const json = await Post("/playlists/", { title, songIds })
    return Playlist.FromDict(json)
}
export async function RenamePlaylist(id: id, title: string) {
    const json = await Patch(`/playlists/${id}`, { title })
    return Playlist.FromDict(json)
}
export async function DeletePlaylist(id: id) {
    await Delete(`/playlists/${id}`)
}
export async function ReorderPlaylistSongs(id: id, newOrder: id[]) {
    await Put(`/playlists/${id}/songs/order`, { order: newOrder })
}
export async function ReorderPlaylists(newOrder: id[]) {
    await Put(`/playlists/order`, { order: newOrder })
}
