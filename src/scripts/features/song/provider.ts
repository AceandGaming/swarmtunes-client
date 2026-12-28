import { GetSongs, GetSongAudioUrl } from "@ts/api/song"
import { Song } from "@ts/features/song/model"
import SongCache from "@ts/features/song/cache"
import * as SongDatabase from "@ts/features/song/downloads.svelte.ts"

type AudioSource = {
    readonly url: string
    Dispose(): void
}

export default class SongProvider {
    public static async GetMany(ids: id[], retainOrder = false): Promise<Song[]> {
        if (ids.length == 0) {
            return []
        }

        const songs = []
        const missing: id[] = []

        for (const id of ids) {
            const song = SongCache.Get(id)
            if (song) {
                songs.push(song)
            } else {
                missing.push(id)
            }
        }

        if (missing.length > 0) {
            try {
                // Don't open IndexedDB on the critical path when the network
                // can answer immediately; only fall back to downloads offline.
                const newSongs = await GetSongs(missing)
                for (const song of newSongs) {
                    SongCache.Set(song.id, song)
                    songs.push(song)
                }
            } catch (error) {
                const inDatabase = await SongDatabase.GetExists(missing)
                if (inDatabase.length === 0) {
                    throw error
                }
                const localSongs = await SongDatabase.GetMany(inDatabase)
                for (const song of localSongs) {
                    SongCache.Set(song.id, song)
                    songs.push(song)
                }
            }
        }

        if (retainOrder) {
            return songs.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
        }

        return songs
    }
    public static async Get(id: id): Promise<Song | undefined> {
        return (await this.GetMany([id]))[0]
    }
    public static async GetBatched(batches: id[][], retainSongOrder = false): Promise<Song[][]> {
        const merged = batches.flat()

        const songs = await this.GetMany(merged, retainSongOrder)
        const lookup = new Map(songs.map(song => [song.id, song]))

        const result = batches.map(batch =>
            batch.map(id => lookup.get(id)).filter((song): song is Song => song !== undefined)
        )

        return result
    }

    public static async GetAudio(id: id): Promise<AudioSource> {
        const audio = await SongDatabase.GetSongAudio(id)
        if (audio) {
            const url = URL.createObjectURL(audio)
            return {
                url,
                Dispose: () => {
                    URL.revokeObjectURL(url)
                }
            }
        }
        return {
            url: GetSongAudioUrl(id),
            Dispose: () => {}
        }
    }
}
