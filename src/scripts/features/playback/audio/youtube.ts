import AudioPlayer from "@ts/features/playback/audio"
import type { Song } from "@ts/features/song/model"
import Device from "@ts/environment/device.svelte.ts"
import { GetURLFromId } from "@ts/api/external/youtube"

export default class YoutubePlayer extends AudioPlayer {
    public get played(): number {
        return this.audio.currentTime
    }
    public set played(value: number) {
        this.audio.currentTime = value
    }
    public get duration(): number {
        const duration = this.currentSong ? this.currentSong.seconds : this.audio.duration
        return duration > 0 ? duration : 0
    }
    public get isPlaying(): boolean {
        return !this.audio.paused
    }
    public get bufferedAhead(): number {
        const audio = this.audio
        if (!audio) {
            return 0
        }

        const time = audio.currentTime
        const buffered = audio.buffered

        for (let i = 0; i < buffered.length; i++) {
            if (buffered.start(i) <= time && buffered.end(i) >= time) {
                return Math.max(0, buffered.end(i) - time)
            }
        }

        return 0
    }
    public get volume(): number {
        return this.audio.volume
    }
    public set volume(value: number) {
        this.audio.volume = value
    }

    private audio: HTMLAudioElement
    private currentSong: Song | undefined
    private destroyed = false

    constructor(
        onPlay: () => void,
        onPause: () => void,
        onUpdate: () => void,
        onEnded: () => void
    ) {
        super(onPlay, onPause, onUpdate, onEnded)

        this.audio = new Audio()
        this.audio.preload = "auto"

        this.audio.onplay = () => this.TriggerPlay()
        this.audio.onpause = () => this.TriggerPause()
        this.audio.onended = () => this.TriggerEnded()

        this.audio.ontimeupdate = () => {
            if (this.currentSong && this.audio.currentTime > this.currentSong.seconds) {
                this.TriggerEnded()
            }

            this.TriggerUpdate()
        }
    }

    public async Load(song: Song) {
        const info = song.audioInfo
        if (info.type != "youtube") {
            throw new Error("Song is not a youtube song")
        }

        const url = GetURLFromId(info.id)
        this.currentSong = song

        if (this.destroyed) {
            return
        }

        this.audio.src = url
    }

    public WaitForReady(timeout: number = 15000): Promise<void> {
        const audio = this.audio

        return new Promise(resolve => {
            if (this.destroyed || audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
                resolve()
                return
            }

            let done = false
            const finish = () => {
                if (done) {
                    return
                }
                done = true

                clearTimeout(timer)
                audio.removeEventListener("canplay", finish)
                audio.removeEventListener("canplaythrough", finish)
                audio.removeEventListener("error", finish)
                resolve()
            }
            const timer = setTimeout(finish, timeout)

            audio.addEventListener("canplay", finish)
            audio.addEventListener("canplaythrough", finish)
            audio.addEventListener("error", finish)
        })
    }

    public Play(): void {
        if (this.audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA || Device.behavesMobile) {
            this.audio.play()
        } else {
            this.audio.oncanplay = () => {
                this.audio.play()
            }
        }
    }
    public Pause(): void {
        this.audio.pause()
    }
    public SetVolume(volume: number): void {
        this.audio.volume = volume
    }

    public Destroy(): void {
        if (this.destroyed) {
            return
        }
        this.destroyed = true

        this.audio.src = ""
        this.audio.remove()

        // @ts-ignore
        this.audio = null
    }
}
