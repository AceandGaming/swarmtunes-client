import { Playlist } from "@ts/features/playlist/model"
import PlaylistStore from "@ts/features/playlist/store.svelte.ts"
import {
    GetPlaylist,
    AddSongsToPlaylist,
    RemoveSongsFromPlaylist,
    RenamePlaylist,
    DeletePlaylist,
    CreatePlaylist,
    GetPlaylists,
    ReorderPlaylistSongs,
    ReorderPlaylists
} from "@ts/api/playlist"
import { GetPlaylistsWithSong } from "@ts/api/song"
import { RemovePlaylist as UndownloadPlaylist } from "@ts/core/downloads.svelte.ts"

export default class PlaylistProvider {
    public static async Init() {
        const playlists = await GetPlaylists()
        PlaylistStore.Init(playlists)
    }

    public static async Get(id: id): Promise<Playlist> {
        let playlist = PlaylistStore.Get(id)
        if (playlist) {
            return playlist
        }

        playlist = await GetPlaylist(id)
        PlaylistStore.Set(id, playlist)
        return playlist
    }
    public static async GetMany(ids: id[]): Promise<Playlist[]> {
        const playlists = PlaylistStore.GetMany(ids)
        const storedIds = playlists.map(playlist => playlist.id)

        const missing = ids.filter(id => !storedIds.includes(id))
        if (missing.length == 0) {
            return playlists
        }

        const newPlaylists = await GetPlaylists(missing)
        for (const playlist of newPlaylists) {
            PlaylistStore.Set(playlist.id, playlist)
        }

        return [...playlists, ...newPlaylists]
    }
    public static async GetAll() {
        return PlaylistStore.GetAll()
    }

    public static async AddSongsToPlaylist(playlistId: id, songIds: id[]) {
        await AddSongsToPlaylist(playlistId, songIds)
        await PlaylistStore.AddSongsToPlaylist(playlistId, songIds)
    }
    public static async RemoveSongsFromPlaylist(playlistId: id, songIds: id[]) {
        await RemoveSongsFromPlaylist(playlistId, songIds)
        await PlaylistStore.RemoveSongsToPlaylist(playlistId, songIds)
    }
    public static async ToggleSongInPlaylist(playlistId: id, songId: id, add?: boolean) {
        const playlist = await this.Get(playlistId)

        const inPlaylist = playlist.GetSongIds().includes(songId)
        if ((add || add == undefined) && !inPlaylist) {
            await this.AddSongsToPlaylist(playlistId, [songId])
            return
        }
        if ((!add || add == undefined) && inPlaylist) {
            await this.RemoveSongsFromPlaylist(playlistId, [songId])
            return
        }
    }

    public static async RenamePlaylist(playlistId: id, title: string) {
        const newPlaylist = await RenamePlaylist(playlistId, title)
        PlaylistStore.Set(playlistId, newPlaylist)
        return newPlaylist
    }

    public static async DeletePlaylist(playlistId: id) {
        await DeletePlaylist(playlistId)
        PlaylistStore.Delete(playlistId)
        await UndownloadPlaylist(playlistId)
    }
    public static async CreatePlaylist(title: string, songIds?: id[]) {
        const playlist = await CreatePlaylist(title, songIds)
        PlaylistStore.Set(playlist.id, playlist)
        return playlist
    }

    public static async ReorderPlaylist(id: id, newOrder: id[]) {
        await ReorderPlaylistSongs(id, newOrder)
        await PlaylistStore.ReorderPlaylist(id, newOrder)
    }

    public static async GetWithSong(songId: id) {
        const playlists = PlaylistStore.GetAll()

        if (playlists.every(playlist => playlist.loaded)) {
            await Promise.all(playlists.map(playlist => playlist.LoadSongs()))
            return playlists.filter(playlist => playlist.GetSongIds().includes(songId))
        } else {
            const ids = await GetPlaylistsWithSong(songId)
            return playlists.filter(playlist => ids.includes(playlist.id))
        }
    }

    public static async ReorderPlaylists(newOrder: id[]) {
        await ReorderPlaylists(newOrder)
        await PlaylistStore.ReorderPlaylists(newOrder)
    }
}
