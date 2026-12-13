<script lang="ts">
    import { IconArrowsSort } from "@tabler/icons-svelte-runes"
    import SelectMenu from "@ui/components/select-menu.svelte"

    type SortOption = {
        value: string
        label: string
        hint?: string
    }

    type Props = {
        value: string
        options: SortOption[]
        iconOnly?: boolean
    }

    let { value = $bindable(), options, iconOnly = false }: Props = $props()
</script>

<SelectMenu bind:value {options} {iconOnly} icon={IconArrowsSort} placeholder="Sort" />
