<script lang="ts">
    import PlaybackState from "@ts/features/playback/playback.svelte.ts"
    import type { Song } from "@ts/features/song/model"
    import { ContextMenuGroup } from "@ui/context-menu/state.svelte.ts"
    import { IconX } from "@tabler/icons-svelte-runes"

    async function ContextMenu(song: Song) {
        const { CreateSongContextMenu } = await import("@ts/features/song/context-menu")
        let menu = CreateSongContextMenu(song)
        menu = menu.filter(m => m.group !== ContextMenuGroup.Queue)

        menu.push({
            label: "Remove from Queue",
            group: ContextMenuGroup.Queue,
            icon: IconX,
            Action: () => {
                PlaybackState.RemoveFromQueue(song)
            }
        })

        return menu
    }
</script>

<div id="now-playing">
    <div class="title">
        <img
            src="/emotes/evil-cheer.webp"
            alt=""
            width="32"
            height="32"
            loading="lazy"
            fetchpriority="low"
        />
        <h1>Now Playing</h1>
        <img
            src="/emotes/neuro-cheer.webp"
            alt=""
            width="32"
            height="32"
            loading="lazy"
            fetchpriority="low"
        />
    </div>
    <div class="scroll">
        {#if PlaybackState.queue.length > 0}
            {#await import("@ui/components/item-list.svelte") then { default: ItemList }}
                <ItemList
                    items={PlaybackState.queue.slice(0, 20)}
                    extraInfo={false}
                    animate={true}
                    onItemClick={song => PlaybackState.SkipTo(song)}
                    contextMenu={ContextMenu}
                    onReorder={songs =>
                        PlaybackState.ReorderQueue([
                            ...songs.map(s => s.id),
                            ...PlaybackState.queue.slice(songs.length).map(s => s.id)
                        ])}
                    --font-size="0.9rem"
                />
            {/await}
        {/if}
    </div>
</div>

<style>
    #now-playing {
        width: 250px;

        display: flex;
        flex-direction: column;

        padding: 10px;
        padding-bottom: 0;
        gap: 10px;
        background-color: var(--colour-surface);
    }
    .title {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;

        gap: 5px;
        padding-bottom: 5px;

        border-bottom: solid 1px var(--colour-text-muted);
    }
    .title :first-child {
        transform: scaleX(-1);
    }
    .title img {
        height: 32px;
        width: auto;
    }
    h1 {
        font-size: 1.5rem;
    }
    .scroll {
        overflow-y: auto;
        overflow-x: hidden;
        height: 100%;
    }

    @media (max-width: 800px) {
        #now-playing {
            width: 180px;
        }
        img {
            display: none;
        }
    }
</style>
