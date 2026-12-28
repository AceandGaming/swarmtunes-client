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

        const songs: Song[] = []
        const missing: id[] = []

        for (const id of ids) {
            const song = SongCache.Get(id)
            if (song) {
                songs.push(song)
            } else {
                missing.push(id)
            }
        }

        let remaining = missing
        if (remaining.length > 0) {
            const cached = await SongCache.LoadMany(remaining)
            if (cached.size > 0) {
                for (const song of cached.values()) {
                    songs.push(song)
                }
                remaining = remaining.filter(id => !cached.has(id))
            }
        }

        if (remaining.length > 0) {
            try {
                // Don't open the downloads database on the critical path when
                // the network can answer immediately; fall back offline.
                const newSongs = await GetSongs(remaining)
                for (const song of newSongs) {
                    SongCache.Set(song.id, song)
                    songs.push(song)
                }
            } catch (error) {
                const inDatabase = await SongDatabase.GetExists(remaining)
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
            const order = new Map(ids.map((id, index) => [id, index]))
            return songs.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
        }

        return songs
    }
    public static async Get(id: id): Promise<Song | undefined> {
        return (await this.GetMany([id]))[0]
    }

    public static async GetManyProgressive(
        ids: id[],
        onProgress: (songs: Song[]) => void,
        firstChunkSize = 30
    ): Promise<Song[]> {
        if (ids.length <= firstChunkSize) {
            const all = await this.GetMany(ids, true)
            onProgress(all)
            return all
        }

        const firstIds = ids.slice(0, firstChunkSize)
        const restIds = ids.slice(firstChunkSize)
        const first = await this.GetMany(firstIds, true)
        onProgress(first)

        const rest = await this.GetMany(restIds, true)
        const all = [...first, ...rest]
        onProgress(all)
        return all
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
