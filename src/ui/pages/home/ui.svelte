<script lang="ts">
    import PlaybackState from "@ts/features/playback/playback.svelte.ts"
    import ItemSticks from "@ui/components/item-sticks.svelte"
    import { GetHome, GetSwarmFMMetadata, GetSwarmFMTime } from "@ui/pages/home/state.svelte.ts"
    import Cover from "@ui/components/cover.svelte"
    import Ui from "@ts/state/ui.svelte.ts"
    import ItemCards from "@ui/components/item-cards.svelte"
    import ItemList from "@ui/components/item-list.svelte"
    import Link from "@ui/components/link.svelte"
    import Seek from "@ui/components/seek.svelte"
    import { IconPlayerPlayFilled, IconX } from "@tabler/icons-svelte-runes"
    import { Search } from "@ts/api/song"
    import { CreateSongContextMenu } from "@ts/features/song/context-menu"
    import { CreateCollectionContextMenu } from "@ts/features/collection/context-menu"
    import type { Song } from "@ts/features/song/model"
    import playbackController from "@ts/features/playback/playback"
    import { GetAllSongsOfCollections } from "@ts/utils/misc"
    import Markup from "@ui/components/markup.svelte"

    let query: string = $state("")
    let searching = $derived(query.length > 0)
    let songs: Song[] | undefined = $state()

    async function SearchSongs(query: string) {
        songs = await Search(query)
    }

    $effect(() => {
        query
        if (query.length === 0) {
            songs = undefined
        } else {
            const timeout = setTimeout(() => {
                SearchSongs(query)
            }, 200)
            return () => clearTimeout(timeout)
        }
    })

    GetSwarmFMMetadata()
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
                contextMenu={CreateSongContextMenu}
            />
        {/if}
    {:else}
        {const { recentlyPlayed, setlists, discs, originals, mashups } = GetHome()}
        {#await recentlyPlayed then recentlyPlayed}
            {#if recentlyPlayed.length > 0}
                <section class="recently-played">
                    <ItemSticks items={recentlyPlayed} --height="70px" />
                </section>
            {/if}
        {/await}
        <section>
            <div class="recent">
                <div class="box">
                    <div class="text">
                        <h2>Recent Release</h2>
                        <Link class="sub-text" href="setlists">View Setlists</Link>
                    </div>
                    <div class="recent-setlist">
                        {#await Promise.all([setlists, originals])}
                            <Cover />
                            <div class="info">
                                <div class="loading-text"></div>
                            </div>
                        {:then [setlists, originals]}
                            {const recent =
                                setlists[0].date! > originals[0].date! ? setlists[0] : originals[0]}
                            <Cover item={recent} />
                            <div class="info">
                                {#if recent}
                                    <h1><Markup content={recent.displayTitle} /></h1>
                                    <h2>{recent.displayDate!}</h2>
                                    <h2>{recent.subtitle}</h2>
                                {:else}
                                    <h1>No new setlist</h1>
                                {/if}
                            </div>
                            {#if recent}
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
                            {/if}
                        {/await}
                    </div>
                </div>
                <div class="box">
                    <div class="text">
                        <h2>SwarmFM</h2>
                        <!-- svelte-ignore a11y_missing_attribute -->
                        <a
                            class="sub-text"
                            onclick={e => {
                                e.preventDefault()
                                PlaybackState.PlayRadio("neuro21")
                            }}
                        >
                            Play Neuro21 (experimental)
                        </a>
                    </div>
                    <div class="swarmfm">
                        {const meta = $derived(GetSwarmFMMetadata())}
                        {const song = $derived(meta ? meta.current : undefined)}

                        <div
                            class="cover"
                            onclick={() => PlaybackState.PlayRadio("swarmfm")}
                            role="button"
                            tabindex="0"
                        >
                            <img src="/images/swarmfm.webp" alt="" />
                            <div class="overlay"><IconPlayerPlayFilled size="unset" /></div>
                        </div>
                        <div class="info">
                            {#if song === undefined}
                                <div class="loading-text"></div>
                            {:else}
                                <h1>{song.name}</h1>
                                <h2 class="sub-text">{song.artist}</h2>
                            {/if}
                        </div>
                        <Seek played={GetSwarmFMTime()} duration={song ? song.duration : 0} />
                    </div>
                </div>
            </div>
        </section>
        <section class="originals">
            <div style="position: relative;">
                <h1 class="neuro-text">Originals</h1>
                <button
                    class="primary"
                    onclick={async () => {
                        const songs = await GetAllSongsOfCollections(await originals)

                        playbackController.Play({ songs })
                    }}
                >
                    Play
                </button>
            </div>
            {#await originals}
                <div class="box" style="height: 200px">
                    <div class="loading-text"></div>
                </div>
            {:then originals}
                <ItemCards items={originals} />
            {/await}
        </section>
        <section>
            <h1 class="neuro-text">Explore</h1>

            <div class="more">
                <div class="box">
                    <div style="position: relative;">
                        <h2>Mashups</h2>
                        <button
                            class="primary"
                            onclick={async () => {
                                const mashupSongs = await mashups
                                playbackController.Play({ songs: mashupSongs })
                            }}
                        >
                            Play
                        </button>
                    </div>

                    {#await mashups}
                        <div class="loading-text"></div>
                    {:then mashups}
                        <ItemList
                            items={mashups}
                            onItemClick={song => PlaybackState.Play({ song, songs: mashups })}
                            contextMenu={CreateSongContextMenu}
                        />
                    {/await}
                </div>
                <div class="box">
                    <div style="position: relative;">
                        <h2>Discs</h2>
                        <button
                            class="primary"
                            onclick={async () => {
                                const songs = await GetAllSongsOfCollections(await discs)

                                playbackController.Play({ songs })
                            }}
                        >
                            Play
                        </button>
                    </div>

                    {#await discs}
                        <div class="loading-text"></div>
                    {:then discs}
                        <ItemList
                            items={discs}
                            onItemClick={collection => Ui.media.Show(collection)}
                            contextMenu={CreateCollectionContextMenu}
                        />
                    {/await}
                </div>
            </div>
        </section>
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
    .swarmfm > .cover img {
        width: auto;
        height: 100%;
        object-fit: cover;
    }

    @media (hover: hover) {
        .swarmfm > .cover:hover img {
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
