<script lang="ts">
    import type { Component } from "svelte"
    import { IconCheck, IconChevronDown } from "@tabler/icons-svelte-runes"

    type SelectOption = {
        value: string
        label: string
        hint?: string
    }

    type Props = {
        value: string
        options: SelectOption[]
        icon?: Component
        placeholder?: string
        onchange?: (value: string) => void
        iconOnly?: boolean
    }

    let {
        value = $bindable(),
        options,
        icon,
        placeholder = "Select",
        onchange,
        iconOnly = false
    }: Props = $props()

    const id = $props.id()

    let open = $state(false)
    let container: HTMLElement

    let selected = $derived(options.find(option => option.value === value))
    let label = $derived(selected?.label ?? placeholder)

    function Select(option: SelectOption) {
        value = option.value
        onchange?.(option.value)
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

<div class="select-menu" class:icon-only={iconOnly} bind:this={container}>
    <button
        class="select-button no-defaults"
        class:open
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={iconOnly ? `${placeholder}: ${label}` : undefined}
        title={iconOnly ? `${placeholder}: ${label}` : undefined}
        style:anchor-name={`--select-menu-${id}`}
        onclick={() => open = !open}
    >
        {#if icon}
            {const Icon = icon}
            <span class="leading-icon"><Icon size={iconOnly ? 22 : 16} /></span>
        {/if}
        <span class="value">{label}</span>
        <span class="chevron"><IconChevronDown size={14} /></span>
    </button>

    <menu
        class="menu"
        class:visible={open}
        role="menu"
        style:position-anchor={`--select-menu-${id}`}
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
    .select-menu {
        position: relative;
        display: inline-block;

        width: var(--width, 160px);
        max-width: 100%;
    }
    .select-menu.icon-only {
        width: 30px;
    }
    .select-menu.icon-only .select-button {
        justify-content: center;

        padding: 0;

        border: none;
        background: none;

        color: var(--colour-icon);
    }
    .select-menu.icon-only .select-button .leading-icon {
        color: inherit;
    }
    .select-menu.icon-only .value,
    .select-menu.icon-only .chevron {
        display: none;
    }

    .select-button {
        width: 100%;
        height: 30px;

        display: flex;
        align-items: center;
        gap: 6px;

        padding: 0 10px 0 12px;

        border: 1px solid var(--colour-border);
        border-radius: 999px;
        background-color: var(--colour-surface-alt);
        color: var(--colour-text);

        font-size: 1rem;
    }
    .select-button:hover {
        filter: brightness(1.15);
    }
    .select-button .leading-icon {
        flex: 0 0 auto;
        display: flex;
        color: var(--colour-icon);
    }
    .select-button .value {
        flex: 1;
        min-width: 0;

        text-align: left;

        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .select-button .chevron {
        flex: 0 0 auto;
        display: flex;
        color: var(--colour-text-muted);
        transition: transform 0.2s ease;
    }
    .select-button.open .chevron {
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
        font-size: 1rem;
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
        font-size: 0.75rem;
    }
    .option :global(svg) {
        flex: 0 0 auto;
        color: var(--colour-accent);
    }
</style>
