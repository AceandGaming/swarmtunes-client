import type { Playlist } from "@ts/features/playlist/model"
import { SvelteMap } from "svelte/reactivity"
import "@ts/state/session.svelte.ts"

class PlaylistStore {
    private playlists = new SvelteMap<string, Playlist>()
    private playlistOrder: string[] = $state([])

    private playlistArray = $derived(
        this.playlistOrder
            .map(id => this.playlists.get(id))
            .filter((playlist): playlist is Playlist => playlist !== undefined)
    )

    public Init(playlists: Playlist[]) {
        this.Clear()

        for (const playlist of playlists) {
            this.playlists.set(playlist.id, playlist)
            this.playlistOrder.push(playlist.id)
        }
    }

    public Clear() {
        this.playlists.clear()
        this.playlistOrder = []
    }

    public Get(id: id) {
        return this.playlists.get(id)
    }

    public GetMany(ids: id[]) {
        return ids.map(id => this.Get(id))
            .filter(playlist => playlist !== undefined)
    }

    public GetAll() {
        return this.playlistArray
    }

    public Set(id: id, playlist: Playlist) {
        if (!this.playlists.has(id)) {
            this.playlistOrder.push(id)
        }

        this.playlists.set(id, playlist)
    }

    public Delete(id: id) {
        this.playlists.delete(id)
        this.playlistOrder = this.playlistOrder.filter(
            playlistId => playlistId !== id
        )
    }

    public async AddSongsToPlaylist(id: id, songIds: id[]) {
        const playlist = this.Get(id)
        if (!playlist) {
            console.error("Playlist not found", id)
            return
        }

        await playlist.LoadSongs()

        for (const songId of songIds) {
            playlist.AddSong(songId)
        }

        this.Set(id, playlist)
    }

    public async RemoveSongsToPlaylist(id: id, songIds: id[]) {
        const playlist = this.Get(id)
        if (!playlist) {
            console.error("Playlist not found", id)
            return
        }

        await playlist.LoadSongs()

        for (const songId of songIds) {
            playlist.RemoveSong(songId)
        }

        this.Set(id, playlist)
    }

    public async ReorderPlaylist(id: id, newOrder: id[]) {
        const playlist = this.Get(id)
        if (!playlist) {
            console.error("Playlist not found", id)
            return
        }

        await playlist.LoadSongs()

        playlist.items!.sort((a, b) => newOrder.indexOf(a.song) - newOrder.indexOf(b.song))

        return playlist
    }

     public async ReorderPlaylists(newOrder: id[]) {
        this.playlistOrder = newOrder
    }
}


const playlistStore = new PlaylistStore()
export default playlistStore