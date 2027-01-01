<script lang="ts" generics="T extends Item">
    import type { Collection } from "@ts/features/collection/model"
    import type { Playlist } from "@ts/features/playlist/model"
    import { Song } from "@ts/features/song/model"
    import Cover from "@ui/components/cover.svelte"
    import { flipNoScale, FormatDuration } from "@ts/utils/misc"
    import {
        IconDotsVertical,
        IconCircleArrowDownFilled as IconDown,
        IconHeart,
        IconHeartFilled,
        IconMenu2 as IconGripVertical
    } from "@tabler/icons-svelte-runes"
    import { Interaction } from "@ts/utils/interaction"
    import { GetDownloads } from "@ts/features/song/downloads.svelte.ts"
    import type Sortable from "sortablejs"
    import { type Snippet } from "svelte"
    import type { ContextMenuOption } from "@ui/context-menu/state.svelte.ts"
    import ContextMenu from "@ui/context-menu/state.svelte.ts"
    import { auth } from "@ts/state/auth.svelte.ts"
    import Device from "@ts/environment/device.svelte.ts"

    type Item = Playlist | Song | Collection
    type Props<T extends Item> = {
        items: T[]
        animate?: boolean
        extraInfo?: boolean
        contextMenu?: (item: T) => ContextMenuOption[] | Promise<ContextMenuOption[]>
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
    }: Props<T> = $props()

    let element: HTMLElement

    let draggable = $derived(onReorder !== undefined)
    let showHandles = $derived(draggable && Device.behavesMobile)

    let sortable: Sortable | undefined
    let likedSongs = $state<typeof import("@ts/state/liked-songs.svelte.ts")>()

    $effect(() => {
        if (auth.loggedIn && !likedSongs) {
            import("@ts/state/liked-songs.svelte.ts").then(module => (likedSongs = module))
        }
    })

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
            onUpdate: e => {
                const ids = [...e.to.children]
                    .filter(el => el !== e.clone)
                    .map(el => (el as HTMLElement).dataset.id)
                    .filter(id => id !== undefined)

                items = ids.map(id => itemLookup.get(id)).filter(item => item !== undefined)

                onReorder?.(items)
            }
        })
    }

    $effect(() => {
        CreateSortable()

        sortable?.option("disabled", !draggable)
        sortable?.option("handle", Device.behavesMobile ? ".drag-handle" : "")
    })
</script>

{#snippet likeButton(item: Item)}
    {#if auth.loggedIn && item instanceof Song}
        <button
            class="like-button icon-button"
            data-ignore-interaction="true"
            onclick={e => {
                e.stopPropagation()
                likedSongs?.ToggleSongLike(item.id)
            }}
        >
            {#if likedSongs?.IsSongLiked(item.id)}
                <IconHeartFilled />
            {:else}
                <IconHeart />
            {/if}
        </button>
    {/if}
{/snippet}

{#snippet itemContent(item: T)}
    <div class="cover-wrapper">
        <Cover item={item} />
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

        {#if Device.behavesMobile}
            {#if !Device.looksMobile}
                <p class="sub-text duration">{FormatDuration(item.seconds)}</p>
            {/if}

            {@render likeButton(item)}
        {:else}
            <div class="extra-animation-wrapper">
                <p class="sub-text duration">{FormatDuration(item.seconds)}</p>

                {@render likeButton(item)}
            </div>
        {/if}

        {#if contextMenu}
            <button
                class="context-menu-button icon-button"
                data-ignore-interaction="true"
                style:--button-height={Device.behavesMobile ? "65%" : "50%"}
                onclick={async e => {
                    e.stopPropagation()
                    const options = await contextMenu(item)
                    ContextMenu.ShowWithEvent(e, options)
                }}
            >
                <IconDotsVertical size="100%" />
            </button>
        {/if}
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
{/snippet}

<ul bind:this={element} class="item-list">
    {#if animate}
        {#each items as item (item.id)}
            <li
                animate:flipNoScale={{ duration: 300 }}
                class:unavailable={"playable" in item && !item.audioInfo.playable}
                data-id={item.id}
                {@attach Interaction({
                    onContextMenu: async e => {
                        if (!contextMenu) {
                            return
                        }
                        const options = await contextMenu(item)
                        ContextMenu.ShowWithEvent(e, options)
                    },
                    onClick: () => onItemClick?.(item)
                })}
            >
                {@render itemContent(item)}
            </li>
        {/each}
    {:else}
        {#each items as item (item.id)}
            <li
                class:unavailable={"playable" in item && !item.audioInfo.playable}
                data-id={item.id}
                {@attach Interaction({
                    onContextMenu: async e => {
                        if (!contextMenu) {
                            return
                        }
                        const options = await contextMenu(item)
                        ContextMenu.ShowWithEvent(e, options)
                    },
                    onClick: () => onItemClick?.(item)
                })}
            >
                {@render itemContent(item)}
            </li>
        {/each}
    {/if}
</ul>

<style>
    li {
        container-type: inline-size;

        display: flex;
        flex-direction: row;
        align-items: center;

        height: 55px;

        font-size: var(--font-size, 1rem);

        gap: 0.25rem;
        padding: 0.25rem;

        border-radius: 10px;
        cursor: pointer;

        transition: background-color 0.1s ease-out;

        content-visibility: auto;
        contain-intrinsic-size: auto 55px;

        &:hover {
            background-color: #ffffff20;
        }
        &.unavailable {
            filter: grayscale(1);
            cursor: not-allowed;
        }
    }

    .cover-wrapper {
        position: relative;

        flex: 0 1 auto;

        height: 100%;
        aspect-ratio: 1;

        > :global(.cover) {
            height: 100%;
            width: 100%;
        }
        > :global(.tabler-icon) {
            position: absolute;
            right: 1px;
            bottom: 1px;

            height: 14px;
        }
    }

    .info {
        flex: 2;
        min-width: 0;

        h1,
        h2 {
            font-weight: normal;
            overflow: hidden;
            text-overflow: ellipsis;
        }

        h1 {
            font-size: 1em;
        }
        h2 {
            font-size: 0.8em;
        }
    }

    .date-info {
        flex: 1;
        text-align: center;
        font-size: 0.8em;
    }

    .context-menu-button {
        height: var(--button-height);
    }

    .duration {
        text-align: center;
        font-size: 0.8em;
    }

    .extra-animation-wrapper {
        position: relative;

        flex: 1 0 auto;
        max-width: 5em;
        height: 100%;

        display: flex;

        align-items: center;
        justify-content: center;
    }

    li > .duration {
        flex: 1 0 auto;
        max-width: 5em;
    }

    @media (hover: hover) {
        .context-menu-button {
            opacity: 0;
        }

        .like-button {
            position: absolute;
            max-width: 100%;

            z-index: 1;

            opacity: 0;
        }

        .context-menu-button,
        .like-button,
        .duration {
            transition: opacity 0.1s ease-out;
        }

        li:hover {
            .context-menu-button {
                opacity: 1;
            }

            .like-button {
                opacity: 1;
            }
            &:has(.like-button) .duration {
                opacity: 0;
            }
        }
    }

    @container (max-width: 500px) {
        .date-info {
            display: none;
        }
    }
    @container (max-width: 320px) {
        .extra-animation-wrapper {
            display: none;
        }
        .like-button {
            display: none;
        }
        .drag-handle {
            display: none;
        }
    }
</style>
