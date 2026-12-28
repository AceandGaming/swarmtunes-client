import PlaybackController from "@ts/features/playback/playback"
import { ShareSongV1 } from "@ts/api/song"
import { ContextMenuGroup, type ContextMenuOption } from "@ui/context-menu/state.svelte.ts"
import {
    IconPlus,
    IconShare3,
    IconPlaylistAdd,
    IconFileExport,
    IconEdit,
    IconBug
} from "@tabler/icons-svelte-runes"
import type { Song } from "@ts/features/song/model"
import { AddToPlaylist, CopyToClipboard, EditSong } from "@ui/popup/state.svelte.ts"
import { auth } from "@ts/state/auth.svelte.ts"
import Toasts from "@ui/toasts/state.svelte.ts"
import { ExportSong } from "@ts/utils/export"

export function CreateSongContextMenu(song: Song): ContextMenuOption[] {
    const features = song.features

    if (features.isRadio) {
        return []
    }

    return [
        {
            label: "Add to Queue",
            group: ContextMenuGroup.Queue,
            icon: IconPlus,
            Action: () => PlaybackController.AddToQueue(song),
            visible: features.queueable
        },
        {
            label: "Add to Playlist",
            group: ContextMenuGroup.Playlist,
            icon: IconPlaylistAdd,
            Action: () => AddToPlaylist(song),
            visible: auth.loggedIn && features.addToPlaylist
        },
        {
            label: "Share",
            group: ContextMenuGroup.Share,
            icon: IconShare3,
            Action: async () => {
                const url = "https://share.swarmtunes.com/?s=" + (await ShareSongV1(song.id))
                CopyToClipboard(url)
            },
            visible: features.sharing
        },
        {
            label: "Export",
            group: ContextMenuGroup.Share,
            icon: IconFileExport,
            Action: () => {
                const RemoveToast = Toasts.AddPersistent("Exporting...")
                try {
                    ExportSong(song)
                } finally {
                    RemoveToast()
                }
            },
            visible: features.exporting
        },
        {
            label: "Edit Song",
            group: ContextMenuGroup.Admin,
            icon: IconEdit,
            Action: () => EditSong(song)
        },
        {
            label: "Copy ID",
            group: ContextMenuGroup.Admin,
            icon: IconBug,
            Action: () => CopyToClipboard(song.id)
        }
    ]
}
