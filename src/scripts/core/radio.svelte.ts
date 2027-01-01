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

    private active = false
    private interval: ReturnType<typeof setInterval> | undefined

    private lastFetch?: number
    private lastTime: number

    private subscribers: Set<number>
    private nextId: number

    private metadataStale: boolean

    private async UpdateMeta() {
        console.log("Fetching metadata")

        const Update = () => {
            if (this.active) {
                this.UpdateMeta()
            } else {
                this.metadataStale = true
            }
        }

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

            this.metadataStale = false

            setTimeout(() => Update(), secondsTillEnd * 1000)
        } catch (error) {
            console.warn("Failed to update radio metadata", error)
            setTimeout(() => Update(), 10_000)
        }
    }

    constructor(private FetchMeta: () => Promise<Metadata>) {
        this.currentTime = $state(0)
        this.duration = $state(0)

        this.currentSong = $state()
        this.lastTime = 0

        // eslint-disable-next-line svelte/prefer-svelte-reactivity
        this.subscribers = new Set()
        this.metadataStale = true
        this.nextId = 0
    }

    public Subscribe() {
        const id = this.nextId
        this.nextId += 1

        this.Start()

        this.subscribers.add(id)
        return id
    }
    public Unsubscribe(id: number) {
        this.subscribers.delete(id)

        if (this.subscribers.size === 0) {
            this.Stop()
        }
    }

    private Start() {
        if (this.active) {
            return
        }
        this.active = true

        console.log("Starting meta update")

        this.interval = setInterval(() => {
            if (this.currentSong && this.lastFetch) {
                this.currentTime = (performance.now() - this.lastFetch) / 1000 + this.lastTime
            }
        }, UPDATE_INTERVAL * 1000)

        if (this.metadataStale) {
            this.UpdateMeta()
        }
    }
    private Stop() {
        console.log("Stopping meta update")

        if (this.interval) {
            clearInterval(this.interval)
            this.interval = undefined
        }

        this.active = false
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
