
<script lang="ts">
    import type { Component } from "svelte"
    import { IconChevronDown } from "@tabler/icons-svelte-runes";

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
    }

    let {
        value = $bindable(),
        options,
        icon: Icon,
        placeholder = "Select"
    }: Props = $props()

    let selected = $derived(
        options.find(option => option.value === value)
    )

    let label = $derived(selected?.label ?? placeholder)
</script>

<div class="select-menu">
    <div class="select-button">
        {#if Icon}
            <span class="leading-icon">
                <Icon size={18} />
            </span>
        {/if}

        <span class="value">{label}</span>

        <span class="chevron" aria-hidden="true"><IconChevronDown size={18}/></span>
    </div>

    <select
        class="native-select"
        bind:value
        aria-label={placeholder}
    >
        {#each options as option (option.value)}
            <option value={option.value}>
                {option.label}
            </option>
        {/each}
    </select>
</div>

<style>
    .select-menu {
        container-type: inline-size;

        position: relative;
        display: block;

        width: var(--width, max(150px));
        max-width: 100%;
        height: 30px;
    }

    .select-button {
        display: flex;
        align-items: center;
        gap: 6px;

        width: 100%;
        height: 100%;
        padding: 0 10px 0 12px;

        border: 1px solid var(--colour-border);
        border-radius: 999px;

        background: var(--colour-surface-alt);
        color: var(--colour-text);

        font-size: 1rem;
        pointer-events: none;
    }

    .leading-icon {
        display: flex;
        flex: 0 0 auto;
        color: var(--colour-icon);
    }

    .value {
        flex: 1;
        min-width: 0;

        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        text-align: left;
    }

    .chevron {
        flex: 0 0 auto;
        color: var(--colour-text-muted);
    }

    .native-select {
        position: absolute;
        inset: 0;

        width: 100%;
        height: 100%;

        opacity: 0;
        cursor: pointer;
    }

    @container (max-width: 120px) {
        .leading-icon {
            display: none;
        }
    }
</style>
