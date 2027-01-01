<script lang="ts">
    import {
        IconX,
        IconPlayerPlayFilled,
        IconCircleArrowDown,
        IconCircleArrowDownFilled,
        IconLoader2,
        IconArrowsSort
    } from "@tabler/icons-svelte-runes"
    import { Song } from "@ts/features/song/model"
    import SongList from "@ui/components/item-list.svelte"
    import Cover from "@ui/components/cover.svelte"
    import PlaybackController from "@ts/features/playback/playback"
    import Ui from "@ts/state/ui.svelte"
    import { CreateSongContextMenu } from "@ts/features/song/context-menu"
    import { ContextMenuGroup } from "@ui/context-menu/state.svelte.ts"
    import PlaylistProvider from "@ts/features/playlist/provider"
    import { Playlist } from "@ts/features/playlist/model.ts"
    import {
        PlaylistDownloaded,
        AddPlaylist,
        RemovePlaylist,
        Downloading
    } from "@ts/core/downloads.svelte.ts"
    import Markup from "@ui/components/markup.svelte"
    import { FormatDuration } from "@ts/utils/misc.ts"
    import { SearchSongsOfCollection } from "@ts/api/collection.ts"
    import { SearchItemsOfPlaylist } from "@ts/api/playlist.ts"
    import { Collection } from "@ts/features/collection/model.ts"
    import SongProvider from "@ts/features/song/provider.ts"
    import SelectMenu from "@ui/components/select-menu.svelte"
    import { auth } from "@ts/state/auth.svelte.ts"

    let loading = $state(true)
    let fullyLoaded = $state(false)

    let songs: Song[] = $state([])
    let media = $derived(Ui.media.current)
    let loadPromise: Promise<Song[]> | undefined

    let query: string = $state("")
    let currentSongs: Song[] = $state([])

    let order: string = $state("userOrder")

    let searchRequestId = 0
    let loadRequestId = 0

    let canReorder = $derived(
        media instanceof Playlist && fullyLoaded && query.length === 0 && order == "userOrder"
    )

    const sortOptions = $derived.by(() => {
        if (media instanceof Collection) {
            return [
                { value: "userOrder", label: "Default" },
                { value: "title", label: "Title" },
                { value: "artist", label: "Artist" }
            ]
        }
        if (media instanceof Playlist) {
            return [
                { value: "userOrder", label: "Custom" },
                // { value: "dateAdded", label: "Date Added" }, //TODO
                { value: "dateN", label: "Date Released (Newest First)" },
                { value: "dateO", label: "Date Released (Oldest First)" },
                { value: "title", label: "Title" },
                { value: "artist", label: "Artist" }
            ]
        }

        return []
    })

    async function SearchSongs(query: string, requestId: number) {
        const source = media
        try {
            let ids: id[]
            if (source instanceof Song) {
                if (requestId !== searchRequestId) {
                    return
                }
                currentSongs = songs
                return
            } else if (source instanceof Collection) {
                ids = await SearchSongsOfCollection(source.id, query)
            } else if (source instanceof Playlist) {
                ids = (await SearchItemsOfPlaylist(source.id, query)).map(i => i.songId)
            } else {
                return
            }

            if (requestId !== searchRequestId || media !== source) {
                return
            }

            const results = await SongProvider.GetMany(ids, true)
            if (requestId !== searchRequestId || media !== source) {
                return
            }
            currentSongs = results
        } catch (error) {
            if (requestId !== searchRequestId || media !== source) {
                return
            }
            console.warn("Failed to search songs", error)
            currentSongs = []
        }
    }

    $effect(() => {
        const currentQuery = query
        const requestId = ++searchRequestId
        if (currentQuery.length === 0) {
            const songsCopy = songs.slice()

            if (order === "title") {
                songsCopy.sort((a, b) => a.title.localeCompare(b.title))
            } else if (order === "dateN") {
                songsCopy.sort((a, b) => b.dateReleased.getTime() - a.dateReleased.getTime())
            } else if (order === "dateO") {
                songsCopy.sort((a, b) => a.dateReleased.getTime() - b.dateReleased.getTime())
            } else if (order === "artist") {
                songsCopy.sort((a, b) => a.artists[0].name.localeCompare(b.artists[0].name))
            }

            currentSongs = songsCopy
        } else {
            const timeout = setTimeout(() => {
                SearchSongs(currentQuery, requestId)
            }, 200)
            return () => clearTimeout(timeout)
        }
    })

    $effect(() => {
        const currentMedia = media
        const requestId = ++loadRequestId
        searchRequestId++

        songs = []
        currentSongs = []
        query = ""
        order = "userOrder"
        loading = true
        fullyLoaded = false
        loadPromise = undefined

        if (!currentMedia) {
            loading = false
            return
        }

        if (currentMedia instanceof Song) {
            songs = [currentMedia]
            loading = false
            fullyLoaded = true
            return
        }

        const load = (async () => {
            if (currentMedia instanceof Collection) {
                await currentMedia.LoadSongs()
            } else if (currentMedia instanceof Playlist) {
                await currentMedia.LoadSongs()
            } else {
                return []
            }

            if (requestId !== loadRequestId || media !== currentMedia) {
                return []
            }

            return await SongProvider.GetManyProgressive(currentMedia.GetSongIds(), partial => {
                if (requestId !== loadRequestId || media !== currentMedia) {
                    return
                }
                loading = false
                songs = partial
            })
        })()

        loadPromise = load
            .then(all => {
                if (requestId !== loadRequestId || media !== currentMedia) {
                    return all
                }
                loading = false
                fullyLoaded = true
                songs = all
                return all
            })
            .catch(error => {
                if (requestId !== loadRequestId || media !== currentMedia) {
                    return songs
                }
                console.warn("Failed to load songs", error)
                loading = false
                return songs
            })
    })

    async function OnItemClick(song: Song) {
        const source = media
        const all = (await loadPromise) ?? songs
        if (media !== source) {
            return
        }
        PlaybackController.Play({ song, songs: all.length > 0 ? all : [song] })
    }
    async function OnCoverClick() {
        if (loading) {
            return
        }
        const source = media
        const all = (await loadPromise) ?? songs
        if (media !== source) {
            return
        }
        PlaybackController.Play({ songs: all })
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
        PlaylistProvider.ReorderPlaylist(
            media.id,
            newOrder.map(song => song.id)
        )
    }
</script>

<div
    id="media-view"
    style:--artwork-url={media?.GetArtwork() ? `url("${media.GetArtwork()}")` : undefined}
>
    <header>
        <div class="cover-parent" onclick={OnCoverClick} role="button" tabindex="0">
            <Cover item={media} />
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
            <button class="icon-button play-button" onclick={OnCoverClick}>
                <IconPlayerPlayFilled size="40" />
            </button>
            <div class="search-box">
                <input bind:value={query} placeholder="Search" type="text" />
                {#if query.length > 0}
                    <button
                        class="clear-search icon-button"
                        type="button"
                        aria-label="Clear search"
                        onclick={() => (query = "")}
                    >
                        <IconX />
                    </button>
                {/if}
            </div>
            {#if media instanceof Playlist && auth.loggedIn}
                {const downloading = $derived(Downloading())}
                {#key downloading}
                    {#await PlaylistDownloaded(media.id) then downloaded}
                        <button
                            class="icon-button download"
                            onclick={async () => {
                                if (downloading) {
                                    return
                                }

                                if (downloaded) {
                                    await RemovePlaylist(media.id)
                                } else {
                                    await AddPlaylist(media.id)
                                }
                            }}
                        >
                            {#if downloading}
                                <IconLoader2 size="30" class="spinner" />
                            {:else if downloaded}
                                <IconCircleArrowDownFilled size="30" />
                            {:else}
                                <IconCircleArrowDown size="30" />
                            {/if}
                        </button>
                    {/await}
                {/key}
            {/if}
            {#if sortOptions.length > 0}
                <div class="sort-control">
                    <SelectMenu
                        bind:value={order}
                        options={sortOptions}
                        icon={IconArrowsSort}
                        placeholder="Sort"
                    />
                </div>
            {/if}
        </nav>
        <button class="close icon-button" onclick={() => Ui.media.Hide()}>
            <IconX size="unset" />
        </button>
    </header>
    <div class="content">
        {#if loading}
            <div class="loading-text"></div>
        {:else}
            <SongList
                items={currentSongs}
                onItemClick={OnItemClick}
                contextMenu={media instanceof Playlist
                    ? CreatePlaylistItemContextMenu
                    : CreateSongContextMenu}
                onReorder={canReorder ? OnReorder : undefined}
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

        filter: blur(3px) brightness(0.55);
    }

    header > .cover-parent {
        position: relative;
        filter: drop-shadow(0 4px 8.5px rgba(0, 0, 0, 40%));
        aspect-ratio: 1;
        max-width: 100%;
        margin: auto;
        cursor: pointer;
        height: 100%;
    }
    header :global(.cover) {
        width: 100%;
        transition: filter 0.1s ease-in-out;
    }
    @media (hover: hover) {
        header > .cover-parent:hover :global(.cover) {
            filter: brightness(0.5);
        }
    }
    header > .cover-parent .overlay {
        position: absolute;
        inset: 0;

        display: flex;

        align-items: center;
        justify-content: center;

        opacity: 0;
        transform: scale(0.4);

        transition:
            opacity 0.1s ease-in-out,
            transform 0.1s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        color: white;
    }
    header > .cover-parent:hover .overlay {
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
        color: #ffffffcc;
    }
    header h3 {
        font-size: clamp(12px, 2vw, 15px);
        font-weight: normal;
        color: #ffffffcc;
    }

    header > nav {
        display: flex;
        flex-direction: row;
        align-items: center;

        min-width: 0;

        grid-column: 1 / -1;
        z-index: 0;
        gap: 5px;
    }
    header > nav .search-box {
        position: relative;

        flex: 0 1 200px;
        min-width: 0;
    }
    header > nav .search-box input {
        width: 100%;

        filter: opacity(0.8);
        transition: filter 0.2s ease-in-out;
        padding: 5px 34px 5px 10px;
        height: 30px;
    }
    header > nav .search-box input:focus {
        filter: opacity(1);
    }
    header > nav .search-box .clear-search {
        position: absolute;
        top: 50%;
        right: 5px;
        translate: 0 -50%;
        cursor: pointer;
    }
    header > nav .sort-control {
        flex: 0 1 max-content;
        min-width: 0;

        display: flex;
        align-items: center;
        gap: 4px;

        margin-left: auto;
    }
    header > nav .play-button {
        display: none;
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
        header > .cover-parent {
            display: none;
        }
        header > nav .play-button {
            display: block;
        }
    }
    @media (max-width: 600px) {
        header {
            padding: 10px;
        }
        button.close {
            top: 10px;
            right: 10px;
            width: 35px;
        }
        header > nav .search-box input {
            font-size: 16px;
            height: 35px;
        }
        .content {
            padding: 10px 5px;
        }
    }
</style>
