import type { Component } from "svelte"
import { Playlist } from "@ts/features/playlist/model"
import type { Song } from "@ts/features/song/model"

import Toasts from "@ui/toasts/state.svelte.ts"

type PopupRequest = {
    import: () => Promise<{ default: Component<any> }>
    props?: Record<string, unknown>
}

let currentPopup: PopupRequest | undefined = $state.raw()

export function GetPopup() {
    return currentPopup
}

export function ShowLogin() {
    currentPopup = {
        import: () => import("@ui/popup/dialogs/login.svelte")
    }
}
export function ConfirmAction(message: string): Promise<boolean> {
    return new Promise(resolve => {
        currentPopup = {
            import: () => import("@ui/popup/dialogs/confirm-action.svelte"),
            props: {
                message,
                resolve
            }
        }
    })
}
export function SelectPlaylist(): Promise<Playlist | undefined> {
    return new Promise(resolve => {
        currentPopup = {
            import: () => import("@ui/popup/dialogs/select-playlist.svelte"),
            props: {
                resolve
            }
        }
    })
}
export async function CopyToClipboard(link: string) {
    try {
        await navigator.clipboard.writeText(link)
        Toasts.Add("Copied to clipboard", "success")
    } catch {
        await new Promise(resolve => {
            currentPopup = {
                import: () => import("@ui/popup/dialogs/copy-link.svelte"),
                props: {
                    resolve,
                    link
                }
            }
        })
    }
}
export function CreatePlaylist() {
    currentPopup = {
        import: () => import("@ui/popup/dialogs/create-playlist.svelte")
    }
}
export function DeletePlaylist(playlist: Playlist) {
    currentPopup = {
        import: () => import("@ui/popup/dialogs/delete-playlist.svelte"),
        props: {
            playlist
        }
    }
}
export function RenamePlaylist(playlist: Playlist) {
    currentPopup = {
        import: () => import("@ui/popup/dialogs/rename-playlist.svelte"),
        props: {
            playlist
        }
    }
}
export function AddToPlaylist(song: Song) {
    currentPopup = {
        import: () => import("@ui/popup/dialogs/add-to-playlist.svelte"),
        props: {
            song
        }
    }
}
export function EditSong(song: Song) {
    currentPopup = {
        import: () => import("@ui/popup/dialogs/edit-song.svelte"),
        props: {
            song
        }
    }
}
