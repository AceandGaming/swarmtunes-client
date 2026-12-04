import PlaybackController from "@ts/features/playback/playback"
import PlaylistProvider from "@ts/features/playlist/provider"
import { ContextMenuGroup, type ContextMenuOption } from "@ui/context-menu/state.svelte.ts"
import type { Playlist } from "@ts/features/playlist/model"
import { IconPlus, IconPlaylistAdd, IconTrash, IconEdit, IconPlayerPlayFilled, IconBug } from "@tabler/icons-svelte-runes"
import * as Popups from "@ui/popup/state.svelte.ts"
import Toasts from "@ui/toasts/state.svelte"


export function CreatePlaylistContextMenu(playlist: Playlist): ContextMenuOption[] {
    return [
        {
            label: "Play Now",
            icon: IconPlayerPlayFilled,
            Action: async () => PlaybackController.Play({ songs: await playlist.GetSongs() })
        },
        {
            label: "Rename",
            group: ContextMenuGroup.Edit,
            icon: IconEdit,
            Action: () => Popups.RenamePlaylist(playlist)
        },
        {
            label: "Delete",
            group: ContextMenuGroup.Edit,
            icon: IconTrash,
            visible: playlist.type === "user",
            Action: async () => {
                Popups.DeletePlaylist(playlist)
            }
        },
        {
            label: "Add To Playlist",
            group: ContextMenuGroup.Playlist,
            icon: IconPlaylistAdd,
            Action: async () => {
                const otherPlaylist = await Popups.SelectPlaylist()
                if (!otherPlaylist || playlist.id === otherPlaylist.id) {
                    return
                }
                const songIds = playlist.GetSongIds()

                try {
                    await PlaylistProvider.AddSongsToPlaylist(otherPlaylist.id, songIds)
                }
                catch (e) {
                    console.error(e)
                }
            }
        },
        {
            label: "New Playlist",
            group: ContextMenuGroup.Playlist,
            icon: IconPlus,
            Action: () => Popups.CreatePlaylist()
        },
        {
            label: "Copy ID",
            group: ContextMenuGroup.Admin,
            icon: IconBug,
            Action: () => Popups.CopyToClipboard(playlist.id)
        },
    ]
}