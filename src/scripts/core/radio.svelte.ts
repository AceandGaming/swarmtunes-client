import { CreateSongFromNeuro21, FetchNeuro21Meta } from "@ts/api/external/neuro21"
import { CreateSongFromSwarmFM, FetchSwarmFMMeta } from "@ts/api/external/swarmfm"
import type { Song } from "@ts/features/song/model"

const UPDATE_INTERVAL = 0.5

type Metadata = {
    currentTime: number
    duration: number
    song: Song
}

export class RadioLiveMeta {
    public currentTime: number
    public duration: number

    public currentSong: Song | undefined

    private async UpdateMeta() {
        const meta = await this.FetchMeta()

        this.currentTime = meta.currentTime
        this.duration = meta.duration
        this.currentSong = meta.song

        let secondsTillEnd = meta.duration - meta.currentTime
        if (secondsTillEnd < 5 || !Number.isFinite(secondsTillEnd)) {
            secondsTillEnd = 5
        }

        setTimeout(() => this.UpdateMeta(), secondsTillEnd * 1000)
    }

    constructor(private FetchMeta: () => Promise<Metadata>) {
        this.currentTime = $state(0)
        this.duration = $state(0)

        this.currentSong = $state()

        setInterval(() => {
            if (this.currentSong) {
                this.currentTime += UPDATE_INTERVAL
            }
        }, UPDATE_INTERVAL * 1000)

        this.UpdateMeta()
    }
}

export const swarmfm = new RadioLiveMeta(async () => {
    const meta = await FetchSwarmFMMeta()
    const song = CreateSongFromSwarmFM(meta.current)

    return {
        currentTime: meta.position,
        duration: meta.current.duration,
        song
    }
})
export const neuro21 = new RadioLiveMeta(async () => {
    const meta = await FetchNeuro21Meta()
    const song = CreateSongFromNeuro21(meta.now_playing)

    return {
        currentTime: meta.now_playing.elapsed,
        duration: meta.now_playing.duration,
        song
    }
})