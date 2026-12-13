<script lang="ts">
    import { IconX, IconPlayerPlayFilled, IconCircleArrowDown, IconCircleArrowDownFilled, IconLoader2, IconInfoCircle } from "@tabler/icons-svelte-runes"
    import { Song } from "@ts/features/song/model"
    import SongList from "@ui/components/item-list.svelte"
    import Cover from "@ui/components/cover.svelte"
    import PlaybackController from "@ts/features/playback/playback"
    import Ui from "@ts/state/ui.svelte"
    import { CreateSongContextMenu } from "@ts/features/song/context-menu"
    import { ContextMenuGroup } from "@ui/context-menu/state.svelte.ts"
    import PlaylistProvider from "@ts/features/playlist/provider"
    import { Playlist } from "@ts/features/playlist/model.ts"
    import { PlaylistDownloaded, AddPlaylist, RemovePlaylist, Downloading } from "@ts/core/downloads.svelte.ts"
    import Markup from "@ui/components/markup.svelte"
    import { FormatDuration } from "@ts/utils/misc.ts"
    import { SearchSongsOfCollection } from "@ts/api/collection.ts"
    import { SearchItemsOfPlaylist } from "@ts/api/playlist.ts"
    import { Collection } from "@ts/features/collection/model.ts"
    import SongProvider from "@ts/features/song/provider.ts"
    import SortMenu from "@ui/components/sort-menu.svelte"

    const sortOptions = [
        { value: "userOrder", label: "Default" },
        { value: "title", label: "Title" },
        { value: "date", label: "Date Released" },
        { value: "duration", label: "Duration" },
    ]

    let loading = $state(true)

    let songs: Song[] = $state([])
    let media = $derived(Ui.media.current)

    let query: string = $state("")
    let currentSongs: Song[] = $state([])

    let order: string = $state("userOrder")

    let canReorder = $derived(media instanceof Playlist && query.length === 0 && order == "userOrder")

    async function SearchSongs(query: string) {
        if (media instanceof Song) {
            currentSongs = songs
        }
        else if (media instanceof Collection) {
            const ids = await SearchSongsOfCollection(media.id, query)
            currentSongs = await SongProvider.GetMany(ids)
        }
        else if (media instanceof Playlist) {
            const ids = (await SearchItemsOfPlaylist(media.id, query)).map(i => i.songId)
            currentSongs = await SongProvider.GetMany(ids)
        }
    }

    $effect(() => {
        query;
        if (query.length === 0) {
            const songsCopy = songs.slice()
            
            if (order === "title") {
                songsCopy.sort((a, b) => a.title.localeCompare(b.title))
            } 
            else if (order === "date") {
                songsCopy.sort((a, b) => b.dateReleased.getTime() - a.dateReleased.getTime())
            } 
            else if (order === "duration") {
                songsCopy.sort((a, b) => b.seconds - a.seconds)
            }

            currentSongs = songsCopy
        }
        else {
            const timeout = setTimeout(() => {
                SearchSongs(query)
            }, 200)
            return () => clearTimeout(timeout)
        }
    })

    $effect(() => {
        if (!media) {
            return
        }

        loading = true
        if (media instanceof Song) {
            songs = [media]
            loading = false
            return
        }

        media.GetSongs().then(s => {
            loading = false
            songs = s
        })
    })

    function OnItemClick(song: Song) {
        PlaybackController.Play({song, songs})
    }
    function OnCoverClick() {
        if (loading) {
            return
        }
        PlaybackController.Play({songs})
    }

    function CreatePlaylistItemContextMenu(song: Song) {
        const menu = CreateSongContextMenu(song)
        menu.push({
            label: "Remove from playlist",
            group: ContextMenuGroup.Playlist,
            icon: IconX,
            Action: () => {
                if (!media) {
                    return
                }
                const id = media.id
                PlaylistProvider.RemoveSongsFromPlaylist(media.id, [song.id]).then(() => {
                    if (id !== media.id) {
                        return
                    }
                    songs = songs.filter(s => s.id !== song.id)
                })
            }
        })
        return menu
    }

    function OnReorder(newOrder: Song[]) {
        if (!(media instanceof Playlist)) {
            return
        }
        PlaylistProvider.ReorderPlaylist(media.id, newOrder.map(song => song.id))
    }
</script>

<div 
    id="media-view"

    style:--artwork-url = {media?.GetArtwork() ? `url("${media.GetArtwork()}")` : undefined}
>
    <header>
        <div class="cover" onclick={OnCoverClick} role="button" tabindex="0">
            <Cover item={media} class="cover-image"/>
            <div class="overlay"><IconPlayerPlayFilled size="unset" /></div>
        </div>
        <div class="text-container">
            {#if media}
                <h1><Markup content={media.displayTitle} /></h1>
                <h2>{media.displayDate}</h2>
                <h3>{`${media.subtitle} - ${FormatDuration(media.seconds)}`}</h3>
            {/if}
        </div>
        <nav>
            <button class="icon-button play-button" onclick={OnCoverClick}><IconPlayerPlayFilled size=40 /></button>
            <input class="search" bind:value={query} placeholder="Search" type="text">
            {#if media instanceof Playlist}
                {const downloading = $derived(Downloading())}
                {#key downloading}
                    {#await PlaylistDownloaded(media.id) then downloaded}
                        
                        <button class="icon-button download" onclick={async () => {
                            if (downloading) {
                                return
                            }

                            if (downloaded) {
                                await RemovePlaylist(media.id)
                            } else {
                                await AddPlaylist(media.id)
                            }
                        }}>
                            {#if (downloading)}
                                <IconLoader2 size=30 class="spinner" />
                            {:else if (downloaded)}
                                <IconCircleArrowDownFilled size=30 />
                            {:else}
                                <IconCircleArrowDown size=30 />
                            {/if}
                        </button>
                    {/await}
                {/key}
            {/if}
            <div class="sort-control">
                <SortMenu bind:value={order} options={sortOptions} />
            </div>
        </nav>
        <button class="close icon-button" onclick={() => Ui.media.Hide()}><IconX size="unset" /></button>
    </header>
    {#if media instanceof Playlist && order !== "userOrder"}
        <div class="reorder-notice">
            <IconInfoCircle size={16} />
            <span>Reordering is only available when sorted by <strong>Default</strong>.</span>
            <button class="no-defaults" onclick={() => order = "userOrder"}>Switch to Default</button>
        </div>
    {/if}
    <div class="content">
        {#if loading}
            <div class="loading-text"></div>
        {:else}
            <SongList 
                items={currentSongs} 
                onItemClick={OnItemClick} 
                contextMenu={media instanceof Playlist ? CreatePlaylistItemContextMenu : CreateSongContextMenu }
                onReorder={canReorder ? OnReorder : undefined}
                animate={true}
            />
        {/if}
    </div>
</div>


<style>
    #media-view {
        display: block;
        overflow-y: auto;
    }

    button.close {
        position: absolute;
        top: 20px;
        right: 20px;
        width: 30px;
    }

    header {
        position: relative;
        display: grid;
        grid-template-columns: min(16vw, 250px) 1fr;
        padding: 20px;
        gap: 20px;

        border-bottom: solid 2px var(--colour-text-muted);
    }
    header::before {
        content: "";
        position: absolute;
        inset: 0;
        height: 100%;
        transform: scale(1.02);

        background: no-repeat center/cover;
        background-image: var(--artwork-url);

        filter: blur(3px) brightness(0.55)
    }

    header > .cover {
        position: relative;
        filter: drop-shadow(0 4px 8.5px rgba(0, 0, 0, 40%));
        aspect-ratio: 1;
        max-width: 100%;
        margin: auto;
        cursor: pointer;
        height: 100%;
    }
    header :global(.cover-image) {
        width: 100%;
        transition: filter 0.1s ease-in-out;
    }
    @media (hover: hover) {
        header > .cover:hover :global(.cover-image) {
            filter: brightness(0.5);
        }
    }
    header > .cover .overlay {
        position: absolute;
        inset: 0;
    
        display: flex;
        
        align-items: center;
        justify-content: center;

        opacity: 0;
        transform: scale(0.4);
        
        transition: opacity 0.1s ease-in-out, transform 0.1s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        color: white;
    }
    header > .cover:hover .overlay {
        opacity: 1;
        transform: scale(0.75);
    }

    header .text-container {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 10px 0;
    }
    header .text-container > * {
        filter: drop-shadow(0 4px 4px rgba(0, 0, 0, 40%));
        white-space: wrap;
    }

    header :is(h1, h2, h3) {
        margin: 0;
        text-align: left;
    }

    header h1 {
        font-size: clamp(24px, 6vw, 48px);
        font-weight: 900;
        color: white;
    }
    header h2 {
        font-size: clamp(16px, 4vw, 32px);
        font-weight: bold;
        color: #FFFFFFCC;
    }
    header h3 {
        font-size: clamp(12px, 2vw, 15px);
        font-weight: normal;
        color: #FFFFFFCC;
    }

    header > nav {
        display: flex;
        flex-direction: row;
        align-items: center;

        grid-column: 1 / -1;
        z-index: 0;
        gap: 5px;
    }
    header > nav .search {
        filter: opacity(0.8);
        transition: filter 0.2s ease-in-out;
        padding: 5px 10px;
        height: 30px;
    }
    header > nav .search:focus {
        filter: opacity(1);
    }
    header > nav .sort-control {
        margin-left: auto;
    }
    header > nav .play-button {
        display: none;
    }

    .reorder-notice {
        display: flex;
        align-items: center;
        gap: 8px;

        margin: 12px 20px 0;
        padding: 8px 12px;

        border: 1px solid var(--colour-border);
        border-radius: 10px;
        background-color: var(--colour-surface-raised);

        color: var(--colour-text-muted);
        font-size: 0.8rem;
    }
    .reorder-notice :global(svg) {
        flex: 0 0 auto;
        color: var(--colour-icon);
    }
    .reorder-notice strong {
        color: var(--colour-text);
        font-weight: 600;
    }
    .reorder-notice button {
        flex: 0 0 auto;

        margin-left: auto;
        padding: 4px 10px;

        border: 1px solid var(--colour-border);
        border-radius: 999px;
        background-color: var(--colour-surface-alt);

        font-size: 0.8rem;
    }

    .content {
        padding: 20px;
    }
    .content > .loading-text {
        margin: auto auto;
    }

    @media (max-width: 700px) {
        header {
            grid-template-columns: 1fr;
        }
        header .text-container {
            padding: 0;
        }
        header > .cover {
            display: none;
        }
        header > nav .play-button {
            display: block;
        }
    }
    @media (max-width: 600px) {
        button.close {
            right: 10px;
            width: 35px;
        }
        .reorder-notice {
            flex-wrap: wrap;
            margin: 10px 5px 0;
        }
        .content {
            padding: 10px 5px;
        }
        header > nav .search {
            font-size: 16px;
            height: 35px;
        }
    }

</style>