import type { RadioLiveMeta } from "@ts/core/radio.svelte"
import AudioPlayer from "@ts/features/playback/audio"
import type { Song } from "@ts/features/song/model"

const RADIO_BUFFER = 2

export default class RadioPlayer extends AudioPlayer {
    public get played(): number {
        return this.radio.currentTime
    }
    public get duration(): number {
        return this.radio.duration
    }

    public set played(value: number) {}
    public get isPlaying(): boolean {
        return !this.audio.paused
    }

    private audio: HTMLAudioElement
    private effectCleanup: ReturnType<typeof $effect.root>
    private radioId: ReturnType<RadioLiveMeta["Subscribe"]>

    constructor(
        onPlay: () => void,
        onPause: () => void,
        onUpdate: () => void,
        onEnded: () => void,
        onMetadata: (song: Song) => void,

        source: string,
        private radio: RadioLiveMeta
    ) {
        super(onPlay, onPause, onUpdate, onEnded)

        this.radioId = radio.Subscribe()

        this.audio = new Audio()

        this.audio.onplay = () => this.TriggerPlay()
        this.audio.onpause = () => this.TriggerPause()
        this.audio.ontimeupdate = () => this.TriggerUpdate()
        this.audio.onended = () => this.TriggerEnded()

        this.audio.src = source + `?now=${Date.now()}`

        this.effectCleanup = $effect.root(() => {
            $effect(() => {
                if (radio.currentSong) {
                    onMetadata(radio.currentSong)
                }
            })
        })
    }
    public Load(): Promise<void> | void {
        this.audio.load()
    }
    public async Play(): Promise<void> {
        const buffered = this.audio.buffered

        if (buffered.length > 0) {
            const end = buffered.end(buffered.length - 1)

            if (Number.isFinite(end) && end > 0) {
                this.audio.currentTime = Math.max(0, end - RADIO_BUFFER)
            }
        }

        await this.audio.play()
    }
    public Pause(): void {
        this.audio.pause()
    }
    public Destroy(): Promise<void> | void {
        this.audio.src = ""
        this.audio.remove()
        // @ts-ignore
        this.audio = null

        this.effectCleanup()

        this.radio.Unsubscribe(this.radioId)
    }
    public SetVolume(volume: number): void {
        this.audio.volume = volume
    }
}
