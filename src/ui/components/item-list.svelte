<script lang="ts" generics="T extends Item">
    import type { Collection } from "@ts/features/collection/model"
    import type { Playlist } from "@ts/features/playlist/model"
    import { Song } from "@ts/features/song/model"
    import Cover from "@ui/components/cover.svelte"
    import { flipNoScale, FormatDuration } from "@ts/utils/misc"
    import { IconDotsVertical, IconCircleArrowDownFilled as IconDown, IconHeart, IconHeartFilled, IconMenu2 as IconGripVertical } from "@tabler/icons-svelte-runes"
    import { Interaction } from "@ts/utils/interaction"
    import { GetDownloads } from "@ts/features/song/downloads.svelte.ts"
    import type Sortable from "sortablejs"
    import { type Snippet } from "svelte"
    import type { ContextMenuOption } from "@ui/context-menu/state.svelte.ts"
    import ContextMenu from "@ui/context-menu/state.svelte.ts"
    import { ToggleSongLike, IsSongLiked } from "@ts/state/liked-songs.svelte.ts"
    import { auth } from "@ts/state/auth.svelte.ts"
    import Device from "@ts/environment/device.svelte.ts"

    type Item = Playlist | Song | Collection
    type Props<T extends Item> = {
        items: T[]
        animate?: boolean
        extraInfo?: boolean
        contextMenu?: (item: T) => ContextMenuOption[]
        onItemClick?: (item: T) => void
        onReorder?: (items: T[]) => void
        trailing?: Snippet<[T]>
    }

    let {
        items = $bindable(),
        animate = false,
        extraInfo = true,
        contextMenu,
        onItemClick,
        onReorder,
        trailing
        
    }: Props<T> = $props();

    let element: HTMLElement

    let toggledFlip = $derived(animate ? flipNoScale : () => ({ duration: 0 }))
    let draggable = $derived(onReorder !== undefined)
    let showHandles = $derived(draggable && Device.behavesMobile)

    let sortable: Sortable | undefined

    let itemLookup = $derived(new Map(items.map(item => [item.id, item])))

    async function CreateSortable() {
        if (!draggable) {
            return
        }
        if (sortable) {
            return
        }

        const Sortable = (await import("sortablejs")).default

        sortable = new Sortable(element, {
            animation: Device.behavesMobile ? 0 : 150,
            disabled: !draggable,
            handle: Device.behavesMobile ? ".drag-handle" : "",
            onUpdate: (e) => {
                const ids = [...e.to.children]
                    .filter(el => el !== e.clone)
                    .map(el => (el as HTMLElement).dataset.id)
                    .filter(id => id !== undefined);

                items = ids
                    .map(id => itemLookup.get(id))
                    .filter(item => item !== undefined);

                onReorder?.(items);
            }
        })
    }

    $effect(() => {
        CreateSortable()

        sortable?.option("disabled", !draggable)
        sortable?.option("handle", Device.behavesMobile ? ".drag-handle" : "")
    })
</script>

<ul bind:this={element} class="item-list">
    {#each items as item (item.id)}
        <li 
            animate:toggledFlip={{ duration: 300}}
            class:unavailable={"playable" in item && !item.audioInfo.playable}

            data-id={item.id}
            
            {@attach Interaction({ 
                onContextMenu: (e) => {
                    if (!contextMenu) {
                        return
                    }
                    ContextMenu.ShowWithEvent(e, contextMenu(item))
                },
                onClick: () => onItemClick?.(item)
            })}
        >
            <div class="cover-wrapper">
                <Cover {item} />
                {#if extraInfo && item instanceof Song && GetDownloads().has(item.id)}
                    <IconDown size="unset" />
                {/if}
            </div>
            <div class="info">
                <h1>
                    {item.displayTitle}
                </h1>
                <h2 class="sub-text">{item.subtitle}</h2>
            </div>
            {#if extraInfo}
                <p class="sub-text date-info">{item.displayDate}</p>
            {/if}
            {#if extraInfo && item instanceof Song}
                {#if auth.loggedIn}
                    <button class="like-button icon-button" onclick={e => {e.stopPropagation(); ToggleSongLike(item.id)}}>
                        {#if IsSongLiked(item.id)}
                            <IconHeartFilled />
                        {:else}
                            <IconHeart />
                        {/if}
                    </button>
                {/if}
                
            {/if}
            {#if extraInfo}
                <p class="sub-text duration">{FormatDuration(item.seconds)}</p>
            {/if}
            {#if contextMenu && extraInfo}
                <button 
                    class="context-menu-button icon-button" 
                    style:--button-height={Device.behavesMobile ? "65%" : "50%"} 
                    onclick={(e) => {e.stopPropagation(); ContextMenu.ShowWithEvent(e, contextMenu(item))}}
                >
                    <IconDotsVertical size="100%" />
                </button>
            {/if}
            {#if trailing}
                <div class="trailing">
                    {@render trailing(item)}
                </div>
            {/if}
            {#if showHandles}
                <button
                    class="drag-handle icon-button"
                    data-ignore-interaction="true"
                    title="Drag to reorder"
                    aria-label="Drag to reorder"
                >
                    <IconGripVertical size={18} />
                </button>
            {/if}

        </li>
    {/each}
</ul>

<style>
    li {
        container-type: inline-size;

        height: 55px;

        display: flex;
        flex-direction: row;
        align-items: center;
    
        gap: 5px;
        padding: 5px;
    
        border-radius: 10px;

        transition: background-color 0.1s ease;
        cursor: pointer;

        content-visibility: auto;
    }
    li:hover {
        background-color: #ffffff20;
    }
    li.unavailable {
        filter: grayscale(1);
        opacity: 0.5;
        cursor: not-allowed;
    }

    li .cover-wrapper {
        flex: 0 0 auto;

        position: relative;
        height: 100%;
        aspect-ratio: 1;
    }
    .cover-wrapper > :global(.cover) {
        height: 100%;
        width: 100%;
    }
    .cover-wrapper > :global(svg) {
        position: absolute;
        right: 1px;
        bottom: 1px;
        height: 12px;
        aspect-ratio: 1;
    }

    li > button {
        height: var(--button-height, 50%);
        aspect-ratio: 1;
    }
    li > .drag-handle {
        box-sizing: content-box;

        flex: 0 0 auto;
        height: 65%;

        padding: 10px 0;

        color: var(--colour-text-muted);
        cursor: grab;
        touch-action: none;
    }
    li > .drag-handle:active {
        cursor: grabbing;
    }
    .duration {
        text-align: center;
        white-space: nowrap;
    }
    .like-button, .duration {
        flex: 0.15;
        min-width: 40px;
    }

    @media (hover: hover) {
        .context-menu-button {
            opacity: 0;
            transition: opacity 0.1s ease;
        }
        .like-button {
            display: none;
        }
        
        li:hover > .context-menu-button{
            opacity: 1;
        }
        li:hover > .like-button {
            display: block;
        }
        li:hover:has(.like-button) > .duration {
            display: none;
        }
    }
    

    li .info {
        flex: 1;
        min-width: 0;

        display: flex;
        flex-direction: column;
        gap: 1px;
    }
    li .date-info {
        flex: 0.5;
        padding-right: 10%;
        text-align: right;
    }

    li :is(h1, h2) {
        font-weight: normal;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
    li h1 {
        font-size: var(--font-size, 1rem);
    }
    h1 > :global(svg) {
        display: inline-block;
        vertical-align: middle;
    }
    li h2 {
        font-size: calc(var(--font-size, 1rem) * 0.8);
    }

    @container (max-width: 500px) {
        .date-info {
            display: none !important;
        }
    }
    @container (max-width: 320px) {
        .like-button, .duration {
            display: none !important;
        }
    }
</style>