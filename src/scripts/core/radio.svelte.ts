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

    private lastFetch?: number
    private lastTime: number

    private async UpdateMeta() {
        const meta = await this.FetchMeta()

        this.currentTime = meta.currentTime
        this.duration = meta.duration
        this.currentSong = meta.song

        this.lastFetch = performance.now()
        this.lastTime = meta.currentTime

        let secondsTillEnd = meta.duration - meta.currentTime
        if (secondsTillEnd < 5 || !Number.isFinite(secondsTillEnd)) {
            secondsTillEnd = 5
        }

        setTimeout(() => this.UpdateMeta(), secondsTillEnd * 1000)
    }

    constructor(
        private FetchMeta: () => Promise<Metadata>
    ) {
        this.currentTime = $state(0)
        this.duration = $state(0)

        this.currentSong = $state()
        this.lastTime = 0

        setInterval(() => {
            if (this.currentSong && this.lastFetch) {
                this.currentTime = (performance.now() - this.lastFetch) / 1000 + this.lastTime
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