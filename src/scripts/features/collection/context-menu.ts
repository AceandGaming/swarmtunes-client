import PlaybackController from "@ts/features/playback/playback"
import PlaylistProvider from "@ts/features/playlist/provider"
import type { Collection } from "@ts/features/collection/model"
import { ContextMenuGroup, type ContextMenuOption } from "@ui/context-menu/state.svelte.ts"
import {
    IconPlaylistAdd,
    IconPlayerPlayFilled,
    IconTrash,
    IconBug
} from "@tabler/icons-svelte-runes"
import { auth } from "@ts/state/auth.svelte.ts"
import Toasts from "@ui/toasts/state.svelte.ts"
import { DeleteCollection } from "@ts/api/collection"
import { ConfirmAction, CopyToClipboard } from "@ui/popup/state.svelte"

export function CreateCollectionContextMenu(collection: Collection): ContextMenuOption[] {
    return [
        {
            label: "Play Now",
            icon: IconPlayerPlayFilled,
            Action: async () => PlaybackController.Play({ songs: await collection.GetSongs() })
        },
        {
            label: "Add To Library",
            group: ContextMenuGroup.Playlist,
            icon: IconPlaylistAdd,
            Action: async () => {
                await collection.LoadSongs()
                try {
                    await PlaylistProvider.CreatePlaylist(collection.title, collection.GetSongIds())
                    Toasts.Add(`Added *${collection.title}* to library`, "success", true)
                } catch (e) {
                    console.error(e)
                    Toasts.Add(`Failed to add *${collection.title}* to library`, "failure", true)
                }
            },
            visible: auth.loggedIn
        },
        {
            label: "Delete",
            group: ContextMenuGroup.Admin,
            icon: IconTrash,
            Action: async () => {
                const confirmed = await ConfirmAction(
                    "Are you sure you want to delete this collection?"
                )
                if (confirmed) {
                    await DeleteCollection(collection.id)
                    Toasts.Add(`Deleted *${collection.title}*`, "success", true)
                }
            }
        },
        {
            label: "Copy ID",
            group: ContextMenuGroup.Admin,
            icon: IconBug,
            Action: () => CopyToClipboard(collection.id)
        }
    ]
}
