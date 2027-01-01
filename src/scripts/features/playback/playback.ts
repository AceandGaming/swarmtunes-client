import SongQueue from "@ts/features/playback/song-queue"
import type { Song } from "@ts/features/song/model"
import StoredValue from "@ts/utils/stored-value"
import PlayerManager, { type RadioType } from "@ts/features/playback/player-manager"
import Toasts from "@ui/toasts/state.svelte.ts"

type Callbacks = {
    loadedSong: (song: Song) => void
    playPause: (playing: boolean) => void
    shuffle: (shuffle: boolean) => void
    repeat: (repeat: boolean) => void
    timeUpdate: (current: number, duration: number) => void
    queueChange: (queue: Song[], loaded: Song[]) => void
    volumeChange: (volume: number) => void
}

class PlaybackController {
    public get currentSong() {
        return this.queue.currentSong
    }

    private volumeStore = new StoredValue("volume", 0.75)

    public get volume() {
        return this.volumeStore.get()
    }
    public set volume(value: number) {
        this.volumeStore.set(value)
        this.audio.SetVolume(value)

        this.Trigger("volumeChange", value)
    }

    private shuffleStore = new StoredValue("shuffle", false)

    public get shuffle() {
        return this.shuffleStore.get()
    }
    private set shuffle(value: boolean) {
        this.shuffleStore.set(value)
    }

    private repeatStore = new StoredValue("repeat", false)

    public get repeat() {
        return this.repeatStore.get()
    }
    private set repeat(value: boolean) {
        this.repeatStore.set(value)
    }

    private queue = new SongQueue()

    private callbacks: {
        [K in keyof Callbacks]?: Callbacks[K][]
    } = {}

    private audio: PlayerManager
    private failureSkipCount: number = 0

    constructor() {
        this.audio = new PlayerManager(
            {
                playPause: playing => this.Trigger("playPause", playing),
                timeUpdate: () => this.OnTimeUpdate(),
                ended: () => this.Next(),
                loadedSong: song => this.Trigger("loadedSong", song)
            },
            () => this.volume,
            () => !this.repeat
        )
    }

    private OnTimeUpdate() {
        const player = this.audio.activePlayer
        if (!player) {
            return
        }

        this.Trigger("timeUpdate", player.played, player.duration)
    }

    private async OnCannotPlay() {
        if (this.failureSkipCount > 3) {
            console.error("Refusing to skip: Too many failures")
            return
        }
        this.failureSkipCount++

        const id = this.currentSong?.id
        setTimeout(() => {
            if (this.currentSong?.id == id) {
                this.Next()
            }
        }, 500) 
    }

    private async PlaySong(song: Song) {
        if (!song.audioInfo.playable) {
            Toasts.Add("Cannot play song", "failure")
            this.OnCannotPlay()
            return
        }

        try {
            const player = await this.audio.RequestPlayer(song)
            await player.Load(song)
            this.Trigger("loadedSong", song)

            await this.audio.BeginPlayback(player, song)

            this.audio.Preload(this.queue.PeekNext())
            this.failureSkipCount = 0
        } catch (error) {
            await this.HandlePlaybackFailure(error, song)
        }
    }
    private async PlaySwarmfm() {
        try {
            const player = await this.audio.RequestRadioPlayer("swarmfm")
            await player.Load(this.currentSong!)

            await this.audio.BeginPlayback(player, this.currentSong!)
        } catch (error) {
            await this.HandlePlaybackFailure(error, this.currentSong)
        }
    }
    private async PlayNeuro21() {
        try {
            const player = await this.audio.RequestRadioPlayer("neuro21")
            await player.Load(this.currentSong!)

            await this.audio.BeginPlayback(player, this.currentSong!)
        } catch (error) {
            await this.HandlePlaybackFailure(error, this.currentSong)
        }
    }

    private async HandlePlaybackFailure(error: unknown, song?: Song) {
        if (error instanceof DOMException) {
            if (error.name === "NotAllowedError" || error.name === "AbortError") {
                return
            }
        }

        console.warn("Playback failed", error)

        const title = song?.displayTitle
        Toasts.Add(title ? `Failed to play "${title}"` : "Playback failed", "failure")

        if (this.repeat || this.queue.loaded.length <= 1) {
            this.Pause()
            return
        }

        await this.OnCannotPlay()
    }

    private async ResumePlayback() {
        const player = this.audio.activePlayer
        if (!player) {
            return
        }

        try {
            await player.Play()
        } catch (error) {
            await this.HandlePlaybackFailure(error, this.currentSong)
        }
    }

    public PlayRadio(type: RadioType) {
        switch (type) {
            case "swarmfm":
                this.PlaySwarmfm()
                break
            case "neuro21":
                this.PlayNeuro21()
                break
        }
    }

    public Play({ song, songs }: { song?: Song; songs?: Song[] } = {}) {
        if (songs) {
            this.queue.PopulateQueue(songs, this.shuffle)
        }
        if (song) {
            if (!songs) {
                this.queue.PopulateQueue([song], this.shuffle)
            }
            this.queue.SkipTo(song)
        }
        if (song || songs) {
            this.TriggerQueue()
            this.PlaySong(this.currentSong!)
        } else {
            this.ResumePlayback()
        }
    }
    public Pause() {
        this.audio.Pause()
    }
    public PlayPause() {
        if (this.audio.activePlayer?.isPlaying) {
            this.Pause()
        } else {
            this.Play()
        }
    }

    public Seek(time: number) {
        const player = this.audio.activePlayer
        if (!player) {
            return
        }

        player.played = time
        this.Trigger("timeUpdate", time, player.duration)
    }
    public SeekPercent(percent: number) {
        const player = this.audio.activePlayer
        if (!player) {
            return
        }

        player.played = player.duration * percent
        this.Trigger("timeUpdate", player.duration * percent, player.duration)
    }
    public SeekSkip(relative: number) {
        const player = this.audio.activePlayer
        if (!player) {
            return
        }

        player.played += relative
        this.Trigger("timeUpdate", player.played, player.duration)
    }

    public SetShuffle(shuffle: boolean) {
        if (this.shuffle === shuffle) return

        this.queue.ReShuffle(shuffle)
        this.TriggerQueue()

        this.shuffle = shuffle
        this.Trigger("shuffle", shuffle)

        this.audio.Preload(this.queue.PeekNext())
    }
    public ToggleShuffle() {
        this.SetShuffle(!this.shuffle)
    }
    public SetRepeat(repeat: boolean) {
        if (this.repeat === repeat) return

        this.repeat = repeat
        this.Trigger("repeat", repeat)

        if (repeat) {
            this.audio.CancelPreload()
        } else {
            this.audio.Preload(this.queue.PeekNext())
        }
    }
    public ToggleRepeat() {
        this.SetRepeat(!this.repeat)
    }

    public async Next() {
        if (this.repeat) {
            const player = this.audio.activePlayer
            if (player) {
                player.played = 0
            }
            return
        }

        const nextSong = this.queue.Next()
        if (!nextSong) {
            return
        }
        this.TriggerQueue()

        try {
            const promoted = await this.audio.TryPromote(nextSong)
            if (promoted) {
                this.Trigger("loadedSong", nextSong)
                await this.audio.BeginPlayback(promoted, nextSong)

                this.audio.Preload(this.queue.PeekNext())
                return
            }
        } catch (error) {
            await this.HandlePlaybackFailure(error, nextSong)
            return
        }

        this.PlaySong(nextSong)
    }
    public async Previous() {
        const player = this.audio.activePlayer

        if (this.repeat || (player && player.played > 10)) {
            if (player) {
                player.played = 0
            }
            return
        }

        const nextSong = this.queue.Previous()
        if (!nextSong) {
            return
        }
        this.TriggerQueue()

        this.PlaySong(nextSong)
    }

    public SkipTo(song: Song) {
        this.queue.SkipTo(song)
        this.TriggerQueue()

        this.PlaySong(this.currentSong!)
    }
    public AddToQueue(song: Song) {
        this.queue.Add(song)
        this.TriggerQueue()

        this.audio.Preload(this.queue.PeekNext())
    }
    public RemoveFromQueue(song: Song) {
        const previousSong = this.queue.currentSong
        this.queue.Remove(song)

        if (this.currentSong !== previousSong && this.currentSong) {
            this.PlaySong(this.currentSong)
        } else {
            this.audio.Preload(this.queue.PeekNext())
        }

        this.TriggerQueue()
    }
    public ReorderQueue(ids: id[]) {
        const previousSong = this.currentSong
        this.queue.Reorder(ids)

        if (previousSong !== this.currentSong) {
            this.PlaySong(this.currentSong!)
        } else {
            this.audio.Preload(this.queue.PeekNext())
        }

        this.TriggerQueue()
    }

    public Destroy() {
        this.audio.Destroy()
    }

    public AddCallback<K extends keyof Callbacks>(event: K, callback: Callbacks[K]) {
        if (!this.callbacks[event]) {
            this.callbacks[event] = []
        }
        this.callbacks[event].push(callback)
    }
    private Trigger<K extends keyof Callbacks>(event: K, ...data: Parameters<Callbacks[K]>) {
        if (!this.callbacks[event]) {
            return
        }
        //console.log("Trigged", event, data)
        this.callbacks[event].forEach(callback =>
            (callback as (...args: typeof data) => void)(...data)
        )
    }
    private TriggerQueue() {
        this.Trigger("queueChange", this.queue.queue, this.queue.loaded)
    }
}

const playbackController = new PlaybackController()
export default playbackController
