import Controller from "@ts/features/playback/playback"
import type { Song } from "@ts/features/song/model"

function CreatePlaybackState() {
    let playing: boolean = $state(false)

    let shuffle: boolean = $state(Controller.shuffle)
    let repeat: boolean = $state(Controller.repeat)
    let volume: number = $state(Controller.volume)

    let played: number = $state(0)
    let duration: number = $state(0)

    let currentSong: Song | undefined = $state(Controller.currentSong)
    let iframe: HTMLIFrameElement | undefined = $state()
    let queue: Song[] = $state([])
    let loaded: Song[] = $state([])

    Controller.AddCallback("playPause", v => (playing = v))
    Controller.AddCallback("shuffle", v => (shuffle = v))
    Controller.AddCallback("repeat", v => (repeat = v))
    Controller.AddCallback("volumeChange", v => (volume = v))
    Controller.AddCallback("timeUpdate", (newPlayed: number, newDuration: number) => {
        played = newPlayed
        duration = newDuration
    })
    Controller.AddCallback("loadedSong", (song, frame) => {
        currentSong = song
        iframe = frame
    })
    Controller.AddCallback("queueChange", (newQueue: Song[], newLoaded: Song[]) => {
        queue = newQueue
        loaded = newLoaded
    })

    return {
        get playing() {
            return playing
        },
        get shuffle() {
            return shuffle
        },
        get repeat() {
            return repeat
        },
        get volume() {
            return volume
        },
        get played() {
            return played
        },
        get duration() {
            return duration
        },
        get currentSong() {
            return currentSong
        },
        get iframe() {
            return iframe
        },
        get queue() {
            return queue
        },
        get loaded() {
            return loaded
        },

        set playing(val) {
            if (val) {
                Controller.Play()
            } else {
                Controller.Pause()
            }
        },

        set shuffle(val) {
            Controller.SetShuffle(val)
        },
        set repeat(val) {
            Controller.SetRepeat(val)
        },
        set volume(val) {
            Controller.volume = val
        },

        set played(val) {
            Controller.Seek(val)
        },

        Play: (...args: Parameters<typeof Controller.Play>) => Controller.Play(...args),
        PlayRadio: (...args: Parameters<typeof Controller.PlayRadio>) =>
            Controller.PlayRadio(...args),
        Pause: () => Controller.Pause(),
        PlayPause: () => Controller.PlayPause(),
        Next: () => Controller.Next(),
        Previous: () => Controller.Previous(),

        Seek: (time: number) => Controller.Seek(time),
        SeekPercent: (percent: number) => Controller.SeekPercent(percent),

        ToggleShuffle: () => Controller.ToggleShuffle(),
        ToggleRepeat: () => Controller.ToggleRepeat(),

        SkipTo: (song: Song) => Controller.SkipTo(song),
        AddToQueue: (song: Song) => Controller.AddToQueue(song),
        RemoveFromQueue: (song: Song) => Controller.RemoveFromQueue(song),
        ReorderQueue: (ids: id[]) => Controller.ReorderQueue(ids)
    }
}

const PlaybackState = CreatePlaybackState()
export default PlaybackState
