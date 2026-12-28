<script lang="ts">
    import PlaybackState from "@ts/features/playback/playback.svelte.ts"
    import ItemSticks from "@ui/components/item-sticks.svelte"
    import { GetHome, GetHomeMashups } from "@ui/pages/home/state.svelte.ts"
    import Cover from "@ui/components/cover.svelte"
    import Ui from "@ts/state/ui.svelte.ts"
    import ItemCards from "@ui/components/item-cards.svelte"
    import ItemList from "@ui/components/item-list.svelte"
    import Link from "@ui/components/link.svelte"
    import Seek from "@ui/components/seek.svelte"
    import { IconPlayerPlayFilled, IconX } from "@tabler/icons-svelte-runes"
    import { Search } from "@ts/api/song"
    import type { Song } from "@ts/features/song/model"
    import type { Collection } from "@ts/features/collection/model"
    import { onMount } from "svelte"
    import playbackController from "@ts/features/playback/playback"
    import { GetAllSongsOfCollections } from "@ts/utils/misc"
    import Markup from "@ui/components/markup.svelte"
    import { neuro21, swarmfm, type RadioLiveMeta } from "@ts/core/radio.svelte"

    type Station = {
        id: "neuro21" | "swarmfm"
        label: string
        radio: RadioLiveMeta
    }
    const stations: Station[] = [
        { id: "swarmfm", label: "SwarmFM", radio: swarmfm },
        { id: "neuro21", label: "Neuro21", radio: neuro21 }
    ]
    let station: Station["id"] = $state("swarmfm")
    const currentRadio = $derived(stations.find(option => option.id === station)!.radio)

    let showMore = $state(false)
    let moreQueued = false

    function RevealMore() {
        if (moreQueued) {
            return
        }
        moreQueued = true
        requestAnimationFrame(() => {
            setTimeout(() => {
                showMore = true
                EnsureSelectedRadio()
                GetHomeMashups()
                    .then(value => (mashups = value))
                    .catch(error => console.warn("Failed to load home mashups", error))
            }, 0)
        })
    }

    function EnsureSelectedRadio() {
        stations.find(option => option.id === station)?.radio.EnsureStarted()
    }

    function SelectStation(id: Station["id"]) {
        station = id
        stations.find(option => option.id === id)?.radio.EnsureStarted()
    }

    const SongContextMenu = (song: Song) =>
        import("@ts/features/song/context-menu").then(module => module.CreateSongContextMenu(song))
    const CollectionContextMenu = (collection: Collection) =>
        import("@ts/features/collection/context-menu").then(module =>
            module.CreateCollectionContextMenu(collection)
        )

    onMount(() => {
        // Cover loading is the critical path; these are fallbacks so the radio
        // card and below-the-fold sections still load if the first cover is
        // slow or fails.
        const radioTimeout = setTimeout(EnsureSelectedRadio, 1500)
        const moreTimeout = setTimeout(RevealMore, 800)
        return () => {
            clearTimeout(radioTimeout)
            clearTimeout(moreTimeout)
        }
    })

    let recentlyPlayed = $state<Collection[] | undefined>()
    let setlists = $state<Collection[] | undefined>()
    let discs = $state<Collection[] | undefined>()
    let originals = $state<Collection[] | undefined>()
    let mashups = $state<Song[] | undefined>()

    function LoadSection<T>(promise: Promise<T>, apply: (value: T) => void) {
        promise.then(apply).catch(error => console.warn("Failed to load home data", error))
    }

    const home = GetHome()
    LoadSection(home.recentlyPlayed, value => (recentlyPlayed = value))
    LoadSection(home.setlists, value => (setlists = value))
    LoadSection(home.discs, value => (discs = value))
    LoadSection(home.originals, value => (originals = value))

    const recent = $derived.by(() => {
        if (!setlists || !originals) {
            return undefined
        }
        if (setlists.length === 0) {
            return originals[0]
        }
        if (originals.length === 0) {
            return setlists[0]
        }
        return setlists[0].date! > originals[0].date! ? setlists[0] : originals[0]
    })
    const recentLoaded = $derived(setlists !== undefined && originals !== undefined)

    let query: string = $state("")
    let searching = $derived(query.length > 0)
    let songs: Song[] | undefined = $state()
    let searchRequestId = 0

    async function SearchSongs(query: string, requestId: number) {
        try {
            const results = await Search(query)
            if (requestId !== searchRequestId) {
                return
            }
            songs = results
        } catch (error) {
            if (requestId !== searchRequestId) {
                return
            }
            console.warn("Failed to search songs", error)
            songs = []
        }
    }

    $effect(() => {
        const currentQuery = query
        const requestId = ++searchRequestId
        if (currentQuery.length === 0) {
            songs = undefined
        } else {
            const timeout = setTimeout(() => {
                SearchSongs(currentQuery, requestId)
            }, 200)
            return () => clearTimeout(timeout)
        }
    })
</script>

<div id="home">
    <div class="search">
        <input type="text" bind:value={query} placeholder="search for a song!" />
        {#if searching}
            <button class="clear-search icon-button" onclick={() => (query = "")}><IconX /></button>
        {/if}
    </div>

    {#if searching}
        {#if !songs}
            <div class="loading-text"></div>
        {:else}
            <ItemList
                items={songs}
                onItemClick={song => PlaybackState.Play({ song, songs })}
                contextMenu={SongContextMenu}
            />
        {/if}
    {:else}
        {#if recentlyPlayed && recentlyPlayed.length > 0}
            <section class="recently-played">
                <ItemSticks items={recentlyPlayed} --height="70px" />
            </section>
        {/if}
        <section>
            <div class="recent">
                <div class="box">
                    <div class="text">
                        <h2>Recent Release</h2>
                        <Link class="sub-text" href="setlists">View Setlists</Link>
                    </div>
                    <div class="recent-setlist">
                        {#if recentLoaded && recent}
                            <Cover
                                item={recent}
                                lazy={false}
                                sizes="(max-width: 600px) 150px, clamp(200px, 20vw, 300px)"
                                onLoaded={RevealMore}
                                onFailed={RevealMore}
                            />
                            <div class="info">
                                <h1><Markup content={recent.displayTitle} /></h1>
                                <h2>{recent.displayDate!}</h2>
                                <h2>{recent.subtitle}</h2>
                            </div>
                            <div class="buttons">
                                <button
                                    class="primary"
                                    onclick={async () =>
                                        PlaybackState.Play({ songs: await recent.GetSongs() })}
                                >
                                    Play
                                </button>
                                <button onclick={() => Ui.media.Show(recent)}>View</button>
                            </div>
                        {:else if recentLoaded}
                            <Cover />
                            <div class="info">
                                <h1>No new setlist</h1>
                            </div>
                        {:else}
                            <Cover />
                            <div class="info">
                                <div class="loading-text"></div>
                            </div>
                        {/if}
                    </div>
                </div>
                <div class="box">
                    <div class="radio-tabs" role="tablist" aria-label="Radio station">
                        {#each stations as option}
                            <button
                                class="no-defaults"
                                role="tab"
                                aria-selected={station === option.id}
                                class:active={station === option.id}
                                onclick={() => SelectStation(option.id)}
                            >
                                {option.label}
                            </button>
                        {/each}
                    </div>
                    <div class="swarmfm">
                        {const song = $derived(currentRadio.currentSong)}

                        {#if showMore}
                            <div
                                class="cover"
                                onclick={() => PlaybackState.PlayRadio(station)}
                                role="button"
                                tabindex="0"
                            >
                                <Cover item={song} />
                                <div class="overlay"><IconPlayerPlayFilled size="unset" /></div>
                            </div>
                            <div class="info">
                                {#if !song}
                                    <div class="loading-text"></div>
                                {:else}
                                    <h1>{song.displayTitle}</h1>
                                    <h2 class="sub-text">{song.displayArtists}</h2>
                                {/if}
                            </div>
                            <Seek
                                played={currentRadio.currentTime}
                                duration={currentRadio.duration}
                            />
                        {:else}
                            <div class="info">
                                <div class="loading-text"></div>
                            </div>
                        {/if}
                    </div>
                </div>
            </div>
        </section>
        <section class="originals">
            <div style="position: relative;">
                <h1 class="neuro-text">Originals</h1>
                {#if showMore}
                    <button
                        class="primary"
                        onclick={async () => {
                            const songs = await GetAllSongsOfCollections(originals ?? [])

                            playbackController.Play({ songs })
                        }}
                    >
                        Play
                    </button>
                {/if}
            </div>
            {#if originals && showMore}
                <ItemCards items={originals} />
            {/if}
        </section>
        {#if showMore}
            <section>
                <h1 class="neuro-text">Explore</h1>

                <div class="more">
                    <div class="box">
                        <div style="position: relative;">
                            <h2>Mashups</h2>
                            <button
                                class="primary"
                                onclick={async () => {
                                    const mashupSongs = mashups ?? []
                                    playbackController.Play({ songs: mashupSongs })
                                }}
                            >
                                Play
                            </button>
                        </div>

                        {#if mashups}
                            <ItemList
                                items={mashups}
                                onItemClick={song => PlaybackState.Play({ song, songs: mashups })}
                                contextMenu={SongContextMenu}
                            />
                        {/if}
                    </div>
                    <div class="box">
                        <div style="position: relative;">
                            <h2>Discs</h2>
                            <button
                                class="primary"
                                onclick={async () => {
                                    const songs = await GetAllSongsOfCollections(discs ?? [])

                                    playbackController.Play({ songs })
                                }}
                            >
                                Play
                            </button>
                        </div>

                        {#if discs}
                            <ItemList
                                items={discs}
                                onItemClick={collection => Ui.media.Show(collection)}
                                contextMenu={CollectionContextMenu}
                            />
                        {/if}
                    </div>
                </div>
            </section>
        {/if}
    {/if}
</div>

<style>
    .search {
        position: relative;
        margin-bottom: 20px;

        width: fit-content;
    }

    .search input {
        padding-right: 40px;
    }
    .clear-search {
        position: absolute;
        top: 50%;
        right: 10px;
        transform: translateY(-50%);
        cursor: pointer;
    }
    .clear-search:active {
        transform: translateY(-50%) scale(0.9);
    }

    #home {
        padding: clamp(1rem, 2vw, 2rem);
        overflow-y: auto;
    }
    section:not(:first-child) {
        margin-top: 2rem;
    }
    section > h1,
    .originals > * > h1 {
        font-size: 2rem;
        margin-bottom: 0.5rem;
    }
    .loading-text {
        margin: auto;
    }

    .box {
        position: relative;

        background-color: color-mix(var(--colour-surface-raised), transparent 20%);
        border-radius: 20px;
        border: solid 1px var(--colour-border);

        padding: 1rem;
    }

    .recent {
        display: grid;
        grid-template-columns: 2fr 2fr;
        grid-template-rows: 1fr;
        gap: 1rem;
    }
    .box > .text {
        display: flex;
        flex-direction: row;
        justify-content: space-between;

        align-items: center;

        margin-bottom: 1rem;
    }
    .radio-tabs {
        display: flex;
        align-items: stretch;
        gap: 18px;
        height: 20px;

        margin-bottom: 1rem;
    }
    .radio-tabs button {
        position: relative;

        display: inline-flex;
        align-items: center;
        height: 20px;

        padding: 0 0 3px;

        font-family: inherit;
        font-size: 15px;
        font-weight: 700;
        line-height: 17px;
        color: var(--colour-text-muted);
        background: transparent;
        border-radius: 0;

        transition: color 0.15s ease;
    }
    .radio-tabs button.active {
        color: var(--colour-text);
    }
    .radio-tabs button.active::after {
        content: "";

        position: absolute;
        right: 0;
        bottom: 0;
        left: 0;

        height: 2px;

        background-color: var(--colour-text);
        border-radius: 999px;
    }
    .radio-tabs button:focus-visible {
        outline: solid 2px var(--colour-text);
        outline-offset: 2px;
    }
    @media (hover: hover) {
        .radio-tabs button:not(.active):hover {
            color: var(--colour-text);
        }
    }
    .recent-setlist {
        display: grid;
        gap: 1rem;

        grid-template-rows: auto auto;
        grid-template-columns: auto 1fr;
        align-items: center;

        grid-template-areas:
            "cover info"
            "cover buttons";

        height: clamp(200px, 20vw, 300px);
    }
    .recent-setlist > :global(.cover) {
        grid-area: cover;
        height: 100%;
        min-height: 0;
    }
    .recent-setlist .info {
        grid-area: info;

        display: flex;
        flex-direction: column;
        gap: 5px;

        margin-top: auto;
    }
    .recent-setlist .buttons {
        grid-area: buttons;
        margin-bottom: auto;
    }
    :is(.recent-setlist, .swarmfm) h1 {
        font-size: 2.2rem;
        font-weight: 900;
        color: white;
    }
    :is(.recent-setlist, .swarmfm) h2 {
        font-size: 1rem;
        font-weight: normal;
        color: #ffffffcc;
    }

    .swarmfm {
        display: grid;
        gap: 1rem;

        grid-template-rows: auto auto;
        grid-template-columns: auto 1fr;
        grid-template-areas:
            "cover info"
            "cover seek";

        height: clamp(200px, 20vw, 300px);
    }
    .swarmfm .info {
        grid-area: info;

        display: flex;
        flex-direction: column;
        gap: 5px;

        margin-top: auto;
        min-width: 0;
    }
    .swarmfm > :global(.seek) {
        grid-area: seek;
    }
    .swarmfm > .cover {
        position: relative;
        grid-area: cover;

        height: 100%;
        min-height: 0;

        cursor: pointer;
    }
    .swarmfm > .cover :global(.cover) {
        width: auto;
        height: 100%;
        object-fit: cover;
    }

    @media (hover: hover) {
        .swarmfm > .cover:hover :global(.cover) {
            filter: brightness(0.5);
        }
    }
    .swarmfm > .cover .overlay {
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
    .swarmfm > .cover:hover .overlay {
        opacity: 1;
        transform: scale(0.75);
    }

    .swarmfm :is(h1, h2) {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
    }

    .originals button.primary {
        position: absolute;
        right: 0;
        top: 50%;
        transform: translateY(-50%);

        height: 25px;
        padding: 0 10px;
    }

    .more {
        display: grid;
        gap: 1rem;

        grid-template-rows: auto;
        grid-template-columns: 1fr 1fr;
        align-items: start;
    }
    .more h2 {
        margin-left: 5px;
        margin-bottom: 0.5rem;
    }
    .more button.primary {
        position: absolute;
        right: 0;
        top: 50%;
        transform: translateY(-50%);

        height: 25px;
        padding: 0 10px;
    }

    @media (max-width: 1200px) {
        .more,
        .recent {
            grid-template-columns: 1fr;
        }
        .swarmfm > .cover {
            max-width: unset;
        }
    }
    @media (max-width: 600px) {
        .recent-setlist,
        .swarmfm {
            height: 150px;
        }
        .radio-tabs {
            gap: 14px;
        }
        .radio-tabs button {
            padding: 0 0 3px;
            font-size: 14px;
        }
        :is(.recent-setlist, .swarmfm) h1 {
            font-size: 1rem;
        }
        :is(.recent-setlist, .swarmfm) h2 {
            font-size: 0.8rem;
        }

        .recently-played > :global(*) {
            --height: 50px !important;
            --width: 150px !important;
            font-size: 0.8rem;
        }
    }
</style>
