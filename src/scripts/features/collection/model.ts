import { GetSongsOfCollection } from "@ts/api/collection"
import { GetCoverUrl } from "@ts/api/song"
import type { Song } from "@ts/features/song/model"
import SongProvider from "@ts/features/song/provider"
import Settings from "@ts/state/settings.svelte.ts"
import { FormatDate } from "@ts/utils/format"

export type CollectionDict = {
    id: id

    title: string
    artworks: Record<string, string>
    date?: string
    disc?: number

    songCount: number
    seconds: number
}

export class Collection {
    public get displayTitle() {
        return this.title
    }
    public get shortTitle() {
        return this.displayDate ?? this.displayTitle
    }
    public get subtitle() {
        return `${this.songCount} Songs`
    }
    public get displayDate() {
        return this.date ? FormatDate(this.date) : undefined
    }

    public get songCount() {
        if (this.songIds) {
            return this.songIds.length
        }
        return this._songCount
    }

    private constructor(
        public readonly id: id,
        public readonly title: string,

        public readonly artworks: Record<string, string>,
        public readonly date: Date | undefined,
        public readonly disc: number | undefined,

        public readonly _songCount: number,
        public readonly seconds: number,

        private songIds?: id[]
    ) {}
    public static FromDict(dict: CollectionDict) {
        return new Collection(
            dict.id,
            dict.title,
            dict.artworks,
            dict.date ? new Date(dict.date) : undefined,
            dict.disc,
            dict.songCount,
            dict.seconds
        )
    }
    public ToDict(): CollectionDict {
        return {
            id: this.id,
            title: this.title,
            artworks: this.artworks,
            date: this.date?.toISOString(),
            disc: this.disc,
            songCount: this._songCount,
            seconds: this.seconds
        }
    }
    public GetArtwork(size: "tiny" | "small" | "medium" | "large" | "extra" = "medium") {
        const path = (key: string) => {
            const value = this.artworks[key]
            return value ? `${key}/${value}` : undefined
        }
        const art =
            this.disc != undefined
                ? path("disc")
                : path("custom") ||
                  path(Settings.preferredArtwork) ||
                  path("default") ||
                  path("disc") ||
                  path("plush")

        if (!art) {
            return
        }

        return GetCoverUrl(art, size)
    }

    public GetSongIds() {
        return this.songIds ?? []
    }
    public async LoadSongs() {
        if (this.songIds == undefined) {
            this.songIds = await GetSongsOfCollection(this.id)
        }
    }
    public async GetSongs(): Promise<Song[]> {
        await this.LoadSongs()

        return await SongProvider.GetMany(this.GetSongIds(), true)
    }
}
