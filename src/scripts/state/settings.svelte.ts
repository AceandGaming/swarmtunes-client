import { isTauri } from "@ts/utils/tauri"

let invokePromise: Promise<(typeof import("@tauri-apps/api/core"))["invoke"]> | undefined
function Invoke(...args: Parameters<(typeof import("@tauri-apps/api/core"))["invoke"]>) {
    invokePromise ??= import("@tauri-apps/api/core").then(module => module.invoke)
    return invokePromise.then(invoke => invoke(...args))
}

const defaultSettings = {
    useOriginalLanguage: false,
    preferredArtwork: "default",
    closeToTray: true,
    discordIpc: true
}

export type Settings = typeof defaultSettings

function Load(): Partial<Settings> | undefined {
    try {
        const value = localStorage.getItem("settings")
        if (value === null) {
            return undefined
        }
        return JSON.parse(value)
    } catch (e) {
        console.error("Failed to get settings", e)
    }
}

const settings = $state<Settings>({
    ...defaultSettings,
    ...(Load() ?? {})
})

$effect.root(() => {
    $effect(() => {
        try {
            localStorage.setItem("settings", JSON.stringify(settings))
        } catch (e) {
            console.error("Failed to save settings", e)
        }
    })
})

if (isTauri()) {
    // Any setting in this object is automatically available to Rust via
    // SettingsState in src-tauri/src/settings.rs.
    $effect.root(() => {
        $effect(() => {
            const snapshot = $state.snapshot(settings)
            Invoke("update_settings", { settings: snapshot }).catch(e => {
                console.error("Failed to sync settings to Rust", e)
            })
        })
    })
}

export default settings
