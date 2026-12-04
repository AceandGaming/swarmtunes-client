import * as Network from "@ts/api/network"
import SongProvider from "@ts/features/song/provider";
import CollectionProvider from "@ts/features/collection/provider";
import PlaylistProvider from "@ts/features/playlist/provider";

export function ImportDebug() {
    Object.assign(globalThis, {
        Network,
        Providers: {
            Song: SongProvider,
            Collection: CollectionProvider,
            Playlist: PlaylistProvider
        }
    })

    console.log("Debug utilities loaded!");
}