import { GetCoverUrl } from "@ts/api/song"
import { Song } from "@ts/features/song/model"

type SwarmFMSong = {
    artist: string
    bpm: number
    duration: number
    id: string
    name: string
    singer: string[]
    album_cover_id?: string
}
type SwarmFMMetadata = {
    previous: SwarmFMSong
    current: SwarmFMSong
    next: SwarmFMSong
    position: number
}

export const SWARMFM_STREAM = "https://cast.sw.arm.fm/stream_aac"

export async function FetchSwarmFMMeta(): Promise<SwarmFMMetadata> {
    const response = await fetch("https://swarm-fm.boopdev.com/v2/player")
    if (!response.ok) {
        throw Error(`Failed to fetch SwarmFM. ${response}`)
    }

    return await response.json()
}
export function CreateSongFromSwarmFM(meta: SwarmFMSong): Song {
    const singers = []
    for (const name of meta.singer) {
        singers.push({ neuro: "Neuro-sama", evil: "Evil Neuro" }[name.toLowerCase()] || name)
    }
    const hasNeuro = meta.singer.includes("neuro")
    const hasEvil = meta.singer.includes("evil")

    let coverUrl

    if (!meta.album_cover_id) {
        let name
        if (hasNeuro && hasEvil) {
            name = "duet"
        } else if (hasNeuro) {
            name = "neuro"
        } else if (hasEvil) {
            name = "evil"
        }

        coverUrl = GetCoverUrl(`default/${name}`, "large")
    } else {
        coverUrl = `https://swarmfm-assets.boopdev.com/album_covers/${meta.album_cover_id}.png`
    }

    const song = new Song(
        "swarmfm",
        meta.name,
        undefined,
        [{ name: meta.artist }],
        singers.map(a => ({ name: a })),
        {},
        new Date(Date.now()),
        "cover",
        meta.duration,
        true,
        "swarmfm",
        meta.id,
        false,
        coverUrl
    )

    return song
}
