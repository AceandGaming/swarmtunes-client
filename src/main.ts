import "@css/themes.css"
import "@css/styles.css"
import "@css/components.css"
import "@css/custom.css"

import App from "./app.svelte"
import { mount } from "svelte"
import { Initialize as InitializeLogin } from "@ts/state/auth.svelte.ts"
import { InitMediaSession } from "@ts/features/playback/media-session.ts"
import PlaybackController from "@ts/features/playback/playback"
import SongProvider from "@ts/features/song/provider"

import { isTauri } from "@ts/utils/tauri"
import { LoadTheme } from "@ts/state/theme.svelte"

document.cookie = "cookie=A cookie for Neuro-sama; max-age=260000; secure; samesite=none; path=/"

async function WaitForHomePrefetch() {
    const ready = window.__swarmtunesPrefetch?.ready
    if (!ready) {
        return
    }
    await Promise.race([ready, new Promise(resolve => setTimeout(resolve, 60))])
}

async function Main() {
    const currentUrl = new URL(window.location.href)

    const songId = currentUrl.searchParams.get("song")
    window.history.replaceState({}, "", location.href)

    await WaitForHomePrefetch()
    InitializeLogin()
    LoadTheme()

    mount(App, { target: document.body })
    setTimeout(InitMediaSession, 0)

    if (songId) {
        SongProvider.Get(songId).then(song => {
            if (song) {
                console.log("Found song", song)
                PlaybackController.Play({ song })
            }
        })
    }
}
async function Update() {
    const { check } = await import("@tauri-apps/plugin-updater")
    let update
    try {
        update = await check()
    } catch (e) {
        console.error(e)
    }
    if (!update) {
        return Main()
    }

    const { default: UpdateScreen } = await import("./update-screen.svelte")
    mount(UpdateScreen, { target: document.body })

    const { relaunch } = await import("@tauri-apps/plugin-process")

    await update.downloadAndInstall()
    await relaunch()
}

window.Debug = async () => {
    const debug = await import("./debug/index")

    debug.ImportDebug()
}

;(async () => {
    if (isTauri()) {
        const { platform } = await import("@tauri-apps/plugin-os")
        if (platform() == "windows") {
            Update()
            return
        }
    }

    Main()
})()
