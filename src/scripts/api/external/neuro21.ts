import { Song } from "@ts/features/song/model"
import { Capitalize } from "@ts/utils/misc"

type Neuro21Song = {
    id: string
    art: string
    custom_feilds: any
    text: string
    artist: string
    title: string
    album: string
}

type Neuro21NowPlaying = {
    played_at: number
    duration: number
    song: Neuro21Song
    elapsed: number
    remaning: number
}

type Neuro21Metadata = {
    station: any
    now_playing: Neuro21NowPlaying
    playing_next: {
        cued_at: number
        played_at: number
        duration: number
        song: Neuro21Song
    }
}

export const NEURO21_STREAM = "https://radio.twinskaraoke.com/listen/neuro_21/radio.mp3"

export async function FetchNeuro21Meta(): Promise<Neuro21Metadata> {
    const response = await fetch("https://radio.twinskaraoke.com/api/nowplaying/neuro_21")
    if (!response.ok) {
        throw Error(`Failed to fetch Neuro21. ${response}`)
    }

    return await response.json()
}
export function CreateSongFromNeuro21(meta: Neuro21NowPlaying): Song {
    const matches = meta.song.title.match(/(.*) \((.*)\)/)

    let title, singer
    if (matches === null) {
        title = meta.song.title
        singer = ""
    }
    else {
        [, title, singer] = matches
    }

    const singers: string[] = singer.split(" & ").map(singer => {
        switch (singer.toLowerCase()) {
            case "neuro":
                return "Neuro-sama"
            case "evil":
                return "Evil Neuro"
            default:
                return Capitalize(singer)
        }
    })

    const artists = meta.song.artist.split("/")
    

    return new Song(
        meta.song.id,
        title,
        undefined,
        artists.map(a => ({ name: a })),
        singers.map(a => ({ name: a })),
        {},
        new Date(Date.now()),
        "cover",
        meta.duration,
        true,
        "neuro21",
        meta.song.id,
        false,
        meta.song.art
    )
}