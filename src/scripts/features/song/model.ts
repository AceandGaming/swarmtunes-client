import { GetCoverUrl } from "@ts/api/song"
import Settings from "@ts/state/settings.svelte.ts"
import { FormatDate } from "@ts/utils/format"

interface Artist {
    name: string
    nameOriginal?: string
}

type SongType = "original" | "collab" | "cover" | "mashup"
type SongAudioType = "gdrive" | "youtube" | "manual" | "neuro21" | "swarmfm"
export type SongDict = {
    id: id
    title: string
    titleOriginal?: string

    artists: Artist[]
    singers: Artist[]
    artworks: Record<string, string>

    dateReleased: string

    type: SongType

    seconds: number

    playable: boolean
    audioType: SongAudioType
    audioId: string
    drmProtected: boolean
}

type SongSupportedFeatures = {
    sharing: boolean
    exporting: boolean
    addToPlaylist: boolean
    queueable: boolean
    isRadio: boolean
}

function GetSupportedFeatures(song: Song): SongSupportedFeatures {
    const type = song.audioInfo.type
    switch (type) {
        case "gdrive":
            return {
                sharing: true,
                exporting: true,
                addToPlaylist: true,
                queueable: true,
                isRadio: false
            }
        case "youtube":
            return {
                sharing: true,
                exporting: false,
                addToPlaylist: true,
                queueable: true,
                isRadio: false
            }
        case "manual":
            return {
                sharing: true,
                exporting: false,
                addToPlaylist: true,
                queueable: true,
                isRadio: false
            }
        case "neuro21":
            return {
                sharing: false,
                exporting: false,
                addToPlaylist: false,
                queueable: false,
                isRadio: true
            }
        case "swarmfm":
            return {
                sharing: false,
                exporting: false,
                addToPlaylist: false,
                queueable: false,
                isRadio: true
            }

        default: {
            const exhaustiveCheck: never = type
            throw new Error(`Unhandled song audio type: ${exhaustiveCheck}`)
        }
    }
}

export class Song {
    public get displayTitle() {
        if (Settings.useOriginalLanguage) {
            return this.titleOriginal ?? this.title
        }
        return this.title
    }
    public get subtitle() {
        return this.displayArtists
    }
    public get displayArtists() {
        if (Settings.useOriginalLanguage) {
            return this.artists.map(a => a.nameOriginal ?? a.name).join(", ")
        }
        return this.artists.map(a => a.name).join(", ")
    }
    public get displaySingers() {
        if (Settings.useOriginalLanguage) {
            return this.singers.map(a => a.nameOriginal ?? a.name).join(", ")
        }
        return this.singers.map(a => a.name).join(", ")
    }

    public get displayCredits() {
        switch (this.type) {
            case "original":
            case "mashup":
                return this.displayArtists
            case "collab":
                return [...new Set(this.singers.concat(this.artists))].map(a => a.name).join(", ")
            case "cover":
                return `${this.displayArtists} • ${this.displaySingers}`
        }
    }

    public get displayDate() {
        return FormatDate(this.dateReleased)
    }

    public get audioInfo() {
        return {
            playable: this.playable,
            type: this.audioType,
            id: this.audioId,
            drmProtected: this.drmProtected
        }
    }

    public get features() {
        return GetSupportedFeatures(this)
    }

    public constructor(
        public readonly id: id,
        public readonly title: string,
        public readonly titleOriginal: string | undefined,
        public readonly artists: Artist[],
        public readonly singers: Artist[],
        public readonly artworks: Record<string, string>,
        public readonly dateReleased: Date,
        public readonly type: SongType,
        public readonly seconds: number,
        private readonly playable: boolean,
        private readonly audioType: SongAudioType,
        private readonly audioId: string,
        private readonly drmProtected: boolean,
        private readonly artworkOverride?: string
    ) {}
    public static FromDict(dict: SongDict) {
        return new Song(
            dict.id,
            dict.title,
            dict.titleOriginal,
            dict.artists,
            dict.singers,
            dict.artworks,
            new Date(dict.dateReleased),
            dict.type,
            dict.seconds,
            dict.playable,
            dict.audioType,
            dict.audioId,
            dict.drmProtected
        )
    }
    public static From(song: Song) {
        return new Song(
            song.id,
            song.title,
            song.titleOriginal,
            song.artists,
            song.singers,
            song.artworks,
            song.dateReleased,
            song.type,
            song.seconds,
            song.playable,
            song.audioType,
            song.audioId,
            song.drmProtected
        )
    }
    public ToDict(): SongDict {
        return {
            id: this.id,
            title: this.title,
            titleOriginal: this.titleOriginal,
            artists: this.artists,
            singers: this.singers,
            artworks: this.artworks,
            dateReleased: this.dateReleased.toISOString(),
            type: this.type,
            seconds: this.seconds,
            playable: this.playable,
            audioType: this.audioType,
            audioId: this.audioId,
            drmProtected: this.drmProtected
        }
    }

    public GetArtwork(size: "tiny" | "small" | "medium" | "large" | "extra" = "medium") {
        if (this.artworkOverride) {
            return this.artworkOverride
        }

        const path = (key: string) => {
            const value = this.artworks[key]
            return value ? `${key}/${value}` : undefined
        }
        const art =
            path("custom") ||
            path(Settings.preferredArtwork) ||
            path("default") ||
            path("disc") ||
            path("plush")

        if (!art) {
            return
        }

        return GetCoverUrl(art, size)
    }
}
