import { NEURO21_STREAM } from "@ts/api/external/neuro21"
import { SWARMFM_STREAM } from "@ts/api/external/swarmfm"
import { neuro21, swarmfm } from "@ts/core/radio.svelte"
import type AudioPlayer from "@ts/features/playback/audio"
import type { Song } from "@ts/features/song/model"

export type RadioType = "swarmfm" | "neuro21"
export type PlayerType = "ogg" | "youtube" | RadioType

type PlayerCallbacks = {
    playPause: (playing: boolean) => void
    timeUpdate: () => void
    ended: () => void
    loadedSong: (song: Song) => void
}

export default class PlayerManager {
    public get activePlayer() {
        return this.player
    }

    private player?: AudioPlayer
    private playerType?: PlayerType

    private preload?: AudioPlayer
    private preloadSong?: Song
    private preloadClass?: typeof AudioPlayer

    private pendingNextSong?: Song
    private preloadPending = false

    private playRequestedAt?: number
    private playRequestedSong?: Song

    constructor(
        private readonly callbacks: PlayerCallbacks,
        private readonly getVolume: () => number,
        private readonly canPreload: () => boolean
    ) {}

    /**
     * Returns the player to use for a song, switching player implementations
     * when needed. Any preload is discarded because the active song changed.
     */
    public async RequestPlayer(song: Song): Promise<AudioPlayer> {
        const PlayerClass = await this.PlayerClassFor(song)

        if (!this.player || this.player.constructor !== PlayerClass) {
            this.player?.Destroy()
            this.player = this.CreatePlayer(PlayerClass)
        }

        this.player.SetVolume(this.getVolume())
        this.CancelPreload()

        return this.player
    }

    public async RequestRadioPlayer(type: RadioType): Promise<AudioPlayer> {
        const { default: PlayerClass } = await import("@ts/features/playback/audio/radio.svelte")

        if (!this.player || this.playerType !== type) {
            this.player?.Destroy()
            // @ts-ignore
            this.player = new PlayerClass(
                () => this.callbacks.playPause(true),
                () => this.callbacks.playPause(false),
                () => this.OnTimeUpdate(),
                () => this.callbacks.ended(),
                song => this.callbacks.loadedSong(song),
                type === "swarmfm" ? SWARMFM_STREAM : NEURO21_STREAM,
                type === "swarmfm" ? swarmfm :  neuro21,
            ) as AudioPlayer
            this.playerType = type
        }

        this.player.SetVolume(this.getVolume())
        this.CancelPreload()

        return this.player
    }

    /**
     * Starts playback and records when the request was made so the real
     * time-to-play can be logged once audio progress begins.
     */
    public async BeginPlayback(player: AudioPlayer, song: Song) {
        this.playRequestedAt = performance.now()
        this.playRequestedSong = song
        try {
            await player.Play()
        } catch (error) {
            this.playRequestedAt = undefined
            this.playRequestedSong = undefined
            throw error
        }
    }

    public Pause() {
        this.player?.Pause()

        this.playRequestedAt = undefined
        this.playRequestedSong = undefined

        this.EvaluatePreload()
    }

    public SetVolume(volume: number) {
        this.player?.SetVolume(volume)
    }

    /**
     * Requests that the given song is preloaded while the current one plays.
     * The download is deferred until it cannot compete with active playback.
     */
    public Preload(nextSong?: Song) {
        this.pendingNextSong = nextSong
        this.preloadPending = !!nextSong

        this.EvaluatePreload()
    }

    public CancelPreload() {
        this.ClearPendingPreload()
        this.DestroyPreload()
    }

    /**
     * Promotes a matching preload to the active player. Returns undefined when
     * there is no usable preload (the caller should request/load normally).
     */
    public async TryPromote(song: Song): Promise<AudioPlayer | undefined> {
        const canPromote =
            this.preload &&
            this.preloadSong?.id === song.id &&
            this.preloadClass === await this.PlayerClassFor(song)

        if (!canPromote) {
            this.CancelPreload()
            return undefined
        }

        const player = this.preload!

        this.ClearPendingPreload()

        this.preload = undefined
        this.preloadSong = undefined
        this.preloadClass = undefined

        // Destroying the old player revokes its own blob URL. The promoted
        // player keeps its URL and takes ownership of it as the active player.
        this.player?.Destroy()
        this.player = player

        player.SetActive(true)
        player.SetVolume(this.getVolume())

        return player
    }

    public Destroy() {
        this.CancelPreload()

        this.player?.Destroy()
        this.player = undefined
    }

    private OnTimeUpdate() {
        const player = this.player
        if (!player) {
            return
        }

        if (this.playRequestedAt !== undefined && player.played > 0) {
            console.debug(
                `[Playback] Time to play "${this.playRequestedSong?.title}" in ${Math.round(performance.now() - this.playRequestedAt)}ms`
            )
            this.playRequestedAt = undefined
            this.playRequestedSong = undefined
        }

        this.callbacks.timeUpdate()
        this.EvaluatePreload()
    }

    private async EvaluatePreload() {
        if (!this.preloadPending) {
            return
        }

        const nextSong = this.pendingNextSong

        if (
            !nextSong ||
            !this.player ||
            !this.canPreload() ||
            this.IsRadioActive() ||
            !nextSong.audioInfo.playable ||
            nextSong.audioInfo.type === "swarmfm" ||
            nextSong.audioInfo.type === "neuro21"
        ) {
            this.ClearPendingPreload()
            this.DestroyPreload()
            return
        }

        const PlayerClass = await this.PlayerClassFor(nextSong)

        if (
            this.preload &&
            this.preloadSong?.id === nextSong.id &&
            this.preloadClass === PlayerClass
        ) {
            this.ClearPendingPreload()
            return
        }

        // Starting a second download while the current song is still buffering
        // makes it compete for bandwidth (very noticeable when throttled).
        // Wait until the current song is fully buffered or paused, otherwise
        // retry on the next time update.
        if (this.IsPlaybackUsingBandwidth()) {
            return
        }

        this.ClearPendingPreload()
        this.StartPreload(nextSong, PlayerClass)
    }

    private IsPlaybackUsingBandwidth() {
        const player = this.player

        if (!player) {
            return false
        }

        // A play has been requested but hasn't produced audio yet: it is still
        // buffering, so don't start another download on top of it.
        if (this.playRequestedAt !== undefined) {
            return true
        }

        if (!player.isPlaying) {
            return false
        }

        const duration = player.duration

        // Unknown duration (e.g. a live stream): there is no safe point to wait for.
        if (duration <= 0) {
            return false
        }

        const remaining = Math.max(0, duration - player.played)

        // Only preload once the current song has buffered all (or almost all)
        // of its audio. Otherwise the next download competes with the active
        // one, which makes playback stall on throttled connections.
        return player.bufferedAhead < remaining - 2
    }

    private async StartPreload(nextSong: Song, PlayerClass: typeof AudioPlayer) {
        this.DestroyPreload()

        const player = this.CreatePlayer(PlayerClass)
        player.SetActive(false)
        player.SetVolume(this.getVolume())

        this.preload = player
        this.preloadSong = nextSong
        this.preloadClass = PlayerClass

        console.debug(`[Playback] Preloading "${nextSong.title}"`)

        try {
            await player.Load(nextSong)

            // A different preload (or none at all) superseded this one while
            // the audio source was loading.
            if (this.preload !== player) {
                return
            }

            await player.WaitForReady()
        } catch (error) {
            if (this.preload === player) {
                this.DestroyPreload()
            }
            console.warn("Failed to preload next song", error)
        }
    }

    private async PlayerClassFor(song: Song): Promise<typeof AudioPlayer> {
        const promise = song.audioInfo.type === "youtube" ? import("@ts/features/playback/audio/youtube") : import("@ts/features/playback/audio/ogg")

        return (await promise).default
    }

    private CreatePlayer(PlayerClass: typeof AudioPlayer): AudioPlayer {
        // @ts-ignore
        return new PlayerClass(
            () => this.callbacks.playPause(true),
            () => this.callbacks.playPause(false),
            () => this.OnTimeUpdate(),
            () => this.callbacks.ended()
        ) as AudioPlayer
    }

    private IsRadioActive() {
        return this.playerType === "neuro21" || this.playerType === "swarmfm"
    }

    private ClearPendingPreload() {
        this.pendingNextSong = undefined
        this.preloadPending = false
    }

    private DestroyPreload() {
        const preload = this.preload

        this.preload = undefined
        this.preloadSong = undefined
        this.preloadClass = undefined

        preload?.Destroy()
    }
}
