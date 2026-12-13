<script lang="ts">
    import { IconArrowsSort, IconCheck, IconChevronDown } from "@tabler/icons-svelte-runes"

    type SortOption = {
        value: string
        label: string
        hint?: string
    }

    type Props = {
        value: string
        options: SortOption[]
    }

    let { value = $bindable(), options }: Props = $props()

    const id = $props.id()

    let open = $state(false)
    let container: HTMLElement

    let selected = $derived(options.find(option => option.value === value) ?? options[0])

    function Select(option: SortOption) {
        value = option.value
        open = false
    }

    function OnPointerDown(event: PointerEvent) {
        if (!open) {
            return
        }
        if (container?.contains(event.target as Node)) {
            return
        }
        open = false
    }

    function OnKeyDown(event: KeyboardEvent) {
        if (event.key === "Escape") {
            open = false
        }
    }
</script>

<svelte:document onpointerdown={OnPointerDown} onkeydown={OnKeyDown} />

<div class="sort-menu" bind:this={container}>
    <button
        class="sort-button no-defaults"
        class:open
        aria-haspopup="menu"
        aria-expanded={open}
        style:anchor-name={`--sort-menu-${id}`}
        onclick={() => open = !open}
    >
        <IconArrowsSort size={16} />
        <span class="value">{selected?.label ?? "Sort"}</span>
        <span class="chevron"><IconChevronDown size={14} /></span>
    </button>

    <menu
        class="menu"
        class:visible={open}
        role="menu"
        style:position-anchor={`--sort-menu-${id}`}
    >
        {#each options as option}
            <li role="none">
                <button
                    class="option no-defaults"
                    class:selected={option.value === value}
                    role="menuitemradio"
                    aria-checked={option.value === value}
                    onclick={() => Select(option)}
                >
                    <span class="text">
                        <span>{option.label}</span>
                        {#if option.hint}
                            <small>{option.hint}</small>
                        {/if}
                    </span>
                    {#if option.value === value}
                        <IconCheck size={16} />
                    {/if}
                </button>
            </li>
        {/each}
    </menu>
</div>

<style>
    .sort-menu {
        position: relative;
        display: inline-block;
    }

    .sort-button {
        height: 30px;
        max-width: 220px;

        display: flex;
        align-items: center;
        gap: 6px;

        padding: 0 10px 0 12px;

        border: 1px solid var(--colour-border);
        border-radius: 999px;
        background-color: var(--colour-surface-alt);
        color: var(--colour-text);

        font-size: 0.85rem;
    }
    .sort-button:hover {
        filter: brightness(1.15);
    }
    .sort-button :global(svg:first-child) {
        flex: 0 0 auto;
        color: var(--colour-icon);
    }
    .sort-button .value {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .sort-button .chevron {
        flex: 0 0 auto;
        display: flex;
        color: var(--colour-text-muted);
        transition: transform 0.2s ease;
    }
    .sort-button.open .chevron {
        transform: rotate(180deg);
    }

    .menu {
        position: fixed;
        position-area: bottom span-right;
        position-try-fallbacks: top span-right, bottom span-left, top span-left;

        min-width: 190px;

        display: flex;
        flex-direction: column;
        gap: 2px;

        margin-top: 6px;
        padding: 5px;

        list-style: none;

        z-index: 50;

        background-color: var(--colour-surface-raised);
        border: 1px solid var(--colour-border);
        border-radius: 12px;
        box-shadow: 0 8px 24px #00000080;

        visibility: hidden;
        opacity: 0;
        transform: translateY(-4px) scale(0.98);
        transform-origin: top left;

        transition:
            opacity 0.15s ease,
            transform 0.15s ease,
            visibility 0s linear 0.15s;
    }
    .menu.visible {
        visibility: visible;
        opacity: 1;
        transform: none;

        transition:
            opacity 0.15s ease,
            transform 0.15s ease;
    }
    .menu li {
        list-style: none;
    }

    .option {
        width: 100%;

        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;

        padding: 7px 9px;

        border-radius: 8px;
        color: var(--colour-text);

        text-align: left;
        font-size: 0.85rem;
    }
    .option:hover {
        background-color: #ffffff14;
    }
    .option.selected {
        background-color: #ffffff0a;
    }
    .option .text {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
    }
    .option.selected .text > span {
        font-weight: 600;
    }
    .option small {
        color: var(--colour-text-muted);
        font-size: 0.72rem;
    }
    .option :global(svg) {
        flex: 0 0 auto;
        color: var(--colour-accent);
    }

    @media (max-width: 600px) {
        .sort-button {
            font-size: 0.8rem;
        }
    }
</style>
