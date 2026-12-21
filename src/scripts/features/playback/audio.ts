import type { Song } from "@ts/features/song/model"

export default abstract class AudioPlayer {
    public abstract get played(): number
    public abstract set played(value: number)
    public abstract get duration(): number
    public abstract get isPlaying(): boolean

    private active = true

    constructor(
        private readonly onPlay: () => void,
        private readonly onPause: () => void,
        private readonly onUpdate: () => void,
        private readonly onEnded: () => void
    ) {}

    public SetActive(active: boolean) {
        this.active = active
    }

    protected TriggerPlay() {
        if (this.active) {
            this.onPlay()
        }
    }
    protected TriggerPause() {
        if (this.active) {
            this.onPause()
        }
    }
    protected TriggerUpdate() {
        if (this.active) {
            this.onUpdate()
        }
    }
    protected TriggerEnded() {
        if (this.active) {
            this.onEnded()
        }
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public async WaitForReady(timeout: number = 15000): Promise<void> {}

    /**
     * Seconds of audio buffered ahead of the current playback position.
     */
    public get bufferedAhead(): number {
        return 0
    }

    public abstract Load(song: Song): Promise<void> | void
    public abstract Play(): void
    public abstract Pause(): void
    public abstract Destroy(): Promise<void> | void
    public abstract SetVolume(volume: number): void

    public GetIframe(): HTMLIFrameElement | undefined {
        return undefined
    }
}
