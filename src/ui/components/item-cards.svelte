<script lang="ts" generics="T extends Item">
    import { Collection } from "@ts/features/collection/model"
    import { Playlist } from "@ts/features/playlist/model"
    import { Song } from "@ts/features/song/model"
    import Cover from "@ui/components/cover.svelte"
    import type { Color } from "colorthief"
    import Ui from "@ts/state/ui.svelte.ts"
    import { IconDisc, IconPlaylist } from "@tabler/icons-svelte-runes"
    import IconNote from "@assets/note.svelte"
    import ContextMenu from "@ui/context-menu/state.svelte.ts"
    import { CreateSongContextMenu } from "@ts/features/song/context-menu"
    import { CreateCollectionContextMenu } from "@ts/features/collection/context-menu"
    import { CreatePlaylistContextMenu } from "@ts/features/playlist/context-menu"
    import { Interaction } from "@ts/utils/interaction"
    import { flipNoScale } from "@ts/utils/misc"
    import Markup from "@ui/components/markup.svelte"
    import type Sortable from "sortablejs"
    import Device from "@ts/environment/device.svelte"

    type Item = Song | Collection | Playlist

    type Props<T extends Item> = {
        items: T[], 
        grid?: boolean, 
        onReorder?: (items: T[]) => void
        animate?: boolean
    }

    let { 
        items = $bindable(), 
        grid = false, 
        onReorder,
        animate = false
    }: Props<T> = $props()

    let element: HTMLElement

    let sortable: Sortable | undefined
    let creatingSortable = false

    let draggable = $derived(onReorder !== undefined)
    let toggledFlip = $derived(animate ? flipNoScale : () => ({ duration: 0 }))
    let itemLookup = $derived(new Map(items.map(item => [item.id, item])))

    async function CreateSortable() {
        if (!draggable || sortable || creatingSortable) {
            return
        }

        creatingSortable = true
        try {
            const Sortable = (await import("sortablejs")).default

            sortable = new Sortable(element, {
                animation: Device.behavesMobile ? 0 : 150,
                disabled: !draggable,
                onUpdate: (e) => {
                    const ids = [...e.to.children]
                        .filter(el => el !== e.clone)
                        .map(el => (el as HTMLElement).dataset.id)
                        .filter(id => id !== undefined)

                    items = ids
                        .map(id => itemLookup.get(id))
                        .filter(item => item !== undefined)

                    onReorder?.(items)
                }
            })
        } finally {
            creatingSortable = false
        }
    }

    $effect(() => {
        CreateSortable()
        sortable?.option("disabled", !draggable)
    })

    function OnCardClick(item: T) {
        Ui.media.Show(item)
    }
    function ShowContextMenu(event: PointerEvent, item: T) {
        let menu
        if (item instanceof Song) {
            menu = CreateSongContextMenu(item)
        } else if (item instanceof Collection) {
            menu = CreateCollectionContextMenu(item)
        } else if (item instanceof Playlist) {
            menu = CreatePlaylistContextMenu(item)
        }
        else {
            return
        }

        ContextMenu.ShowWithEvent(event, menu)
    }
</script>

{#snippet Card(item: T)}
    {let colour: Color | undefined = $state()}
    {let colourCss = $derived.by(() => {
        if (!colour) {
            return undefined
        }
        const hsl = colour.hsl()
        return `hsl(${hsl.h} ${Math.min(hsl.s, 60)}% ${Math.min(hsl.l / 1.1, 60)}%)`
    })}

    <div 
        class="card" 
        style:--colour={colourCss}

        {@attach Interaction({ 
            onContextMenu: (e) => ShowContextMenu(e, item),
            onClick: () => OnCardClick(item)
        })}
    >
        {const Icon = item instanceof Song ? IconNote : item instanceof Collection ? IconDisc : IconPlaylist}
        <div class="art-container">
            <div class="icon"><Icon size=20/></div>
            <Cover item={item} --size="100%" bind:colour />
        </div>
        <h1><Markup content={item.displayTitle} /></h1>
    </div>
{/snippet}


<div 
    class="item-cards"
    class:grid
    bind:this={element}
>
    {#each items as item (item.id)}
        <div 
            class="card-wrapper"
            data-id={item.id}
            animate:toggledFlip={{ duration: 300 }}
        >
            {@render Card(item)}
        </div>
    {/each}
</div>

<style>
    .item-cards {
        display: flex;
        gap: 10px;

        max-width: 100%;
        width: min-content;

        overflow-x: auto;

        padding: 10px;

        background-color: color-mix(var(--colour-surface-raised), transparent 20%);
        border: solid 1px var(--colour-border);
        border-radius: 20px;
    }
    .item-cards.grid {
        flex-wrap: wrap;
        width: max-content;
        justify-content: center;
    }

    .card-wrapper {
        flex: 0 0 auto;
        width: clamp(100px, 22vw, 180px);
    }

    .card {
        width: 100%;

        display: flex;
        flex-direction: column;

        background-color: var(--colour, var(--colour-surface-alt));

        border-radius: 10px;
        transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;

        cursor: pointer;
    }
    .card:hover {
        transform: rotate(2deg) scale(1.05);
        background-color: color-mix(in srgb, var(--colour, var(--colour-surface-alt)) 90%, white);
    }
    .card .art-container {
        position: relative;

        margin: 5px;
        margin-bottom: 0;
        border-radius: 10px;

        overflow: hidden;
    }
    .card h1 {
        display: block;

        width: 75%;
        height: auto;
        min-height: 1lh;
        max-height: 2lh;

        margin: 0 auto;

        overflow: hidden;

        text-align: center;
        font-size: medium;
        white-space: normal;
        overflow-wrap: normal;

        color: white;
    }
    .card .icon {
        position: absolute;

        z-index: 1;

        color: white;
        background-color: #00000070;
        padding: 2px;

        border-bottom-right-radius: 5px;
    }
</style>