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
    }

    let { value = $bindable(), options }: Props = $props()
</script>

<SelectMenu bind:value {options} icon={IconArrowsSort} />
