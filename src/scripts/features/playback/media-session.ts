import PlaybackController from "@ts/features/playback/playback"
import type { Song } from "@ts/features/song/model"
import Device from "@ts/environment/device.svelte.ts"
import { isTauri } from "@tauri-apps/api/core"

async function UpdateTauriMetadata(song: Song) {
    if (!isTauri()) {
        return
    }

    const invoke = (await import("@tauri-apps/api/core")).invoke

    invoke("update_metadata", {
        id: song.id,
        title: song.displayTitle,
        subtitle: song.displayArtists
    })
}

function UpdateMediaMetadata(song: Song) {
    if (!navigator.mediaSession) {
        return
    }

    document.title = `${song.title} - Swarmtunes`

    const art = song.GetArtwork()

    navigator.mediaSession.metadata = new MediaMetadata({
        title: song.displayTitle,
        artist: song.displayArtists,
        album: song.displaySingers,
        artwork: art ? [{ src: art }] : undefined
    })
}

export function UpdateMediaControls({ playPause = false, skipping = false, seeking = false } = {}) {
    const media = navigator.mediaSession

    media.setActionHandler("play", null)
    media.setActionHandler("pause", null)
    media.setActionHandler("stop", null)
    media.setActionHandler("nexttrack", null)
    media.setActionHandler("previoustrack", null)
    media.setActionHandler("seekbackward", null)
    media.setActionHandler("seekforward", null)
    media.setActionHandler("seekto", null)

    if (playPause) {
        media.setActionHandler("play", () => PlaybackController.Play())
        media.setActionHandler("pause", () => PlaybackController.Pause())
        media.setActionHandler("stop", () => PlaybackController.Pause())
    }
    if (skipping) {
        media.setActionHandler("nexttrack", () => PlaybackController.Next())
        media.setActionHandler("previoustrack", () => PlaybackController.Previous())
    }
    if (seeking) {
        if (!Device.behavesMobile) {
            media.setActionHandler("seekbackward", details => {
                PlaybackController.SeekSkip(details.seekOffset ?? 0)
            })
            media.setActionHandler("seekforward", details => {
                PlaybackController.SeekSkip(details.seekOffset ?? 0)
            })
        }
        media.setActionHandler("seekto", details => {
            PlaybackController.Seek(details.seekTime ?? 0)
        })
    }
}

export function InitMediaSession() {
    if (!navigator.mediaSession) {
        return
    }

    navigator.mediaSession.metadata = new MediaMetadata({
        title: "Swarmtunes",
        artist: "nothing playing...",
        artwork: [{ src: "/images/icon.webp", type: "image/webp" }]
    })

    UpdateMediaControls()

    PlaybackController.AddCallback("playPause", playing => {
        navigator.mediaSession.playbackState = playing ? "playing" : "paused"
    })
    PlaybackController.AddCallback("timeUpdate", (played, duration) => {
        navigator.mediaSession.setPositionState({
            position: Math.min(played, duration),
            duration: duration
        })
    })
    PlaybackController.AddCallback("loadedSong", song => {
        UpdateMediaMetadata(song)
        UpdateTauriMetadata(song)
    })
    PlaybackController.AddCallback("queueChange", (_, loaded) => {
        UpdateMediaControls({
            playPause: true,
            skipping: loaded.length > 1,
            seeking: true
        })
    })
}
