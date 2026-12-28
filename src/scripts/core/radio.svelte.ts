import type { Song } from "@ts/features/song/model"

const UPDATE_INTERVAL = 0.5

export const SWARMFM_STREAM = "https://cast.sw.arm.fm/stream_aac"
export const NEURO21_STREAM = "https://radio.twinskaraoke.com/listen/neuro_21/radio.mp3"

type Metadata = {
    currentTime: number
    duration: number
    song: Song
}

export class RadioLiveMeta {
    public currentTime: number
    public duration: number

    public currentSong: Song | undefined

    private started = false
    private timeout: ReturnType<typeof setTimeout> | undefined
                                
    private lastFetch?: number
    private lastTime: number

    private async UpdateMeta() {
        try {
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

            this.timeout = setTimeout(() => this.UpdateMeta(), secondsTillEnd * 1000)
        } catch (error) {
            console.warn("Failed to update radio metadata", error)
            this.timeout = setTimeout(() => this.UpdateMeta(), 10_000)
        }
    }

    constructor(
        private FetchMeta: () => Promise<Metadata>
    ) {
        this.currentTime = $state(0)
        this.duration = $state(0)

        this.currentSong = $state()
        this.lastTime = 0
    }

    public EnsureStarted() {
        if (this.started) {
            return
        }
        this.started = true

        setInterval(() => {
            if (this.currentSong && this.lastFetch) {
                this.currentTime = (performance.now() - this.lastFetch) / 1000 + this.lastTime
            }
        }, UPDATE_INTERVAL * 1000)

        this.UpdateMeta()
    }

    public Stop() {
        if (this.timeout) {
            clearTimeout(this.timeout)
            this.timeout = undefined
        }
    }
}

export const swarmfm = new RadioLiveMeta(async () => {
    const { FetchSwarmFMMeta, CreateSongFromSwarmFM } = await import("@ts/api/external/swarmfm")
    const meta = await FetchSwarmFMMeta()
    const song = CreateSongFromSwarmFM(meta.current)

    return {
        currentTime: meta.position,
        duration: meta.current.duration,
        song
    }
})
export const neuro21 = new RadioLiveMeta(async () => {
    const { FetchNeuro21Meta, CreateSongFromNeuro21 } = await import("@ts/api/external/neuro21")
    const meta = await FetchNeuro21Meta()
    const song = CreateSongFromNeuro21(meta.now_playing)

    return {
        currentTime: meta.now_playing.elapsed,
        duration: meta.now_playing.duration,
        song
    }
})
