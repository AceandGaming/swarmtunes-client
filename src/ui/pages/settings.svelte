<script lang="ts">
    import Toggle from "@ui/components/toggle.svelte"
    import SelectMenu from "@ui/components/select-menu.svelte"
    import Settings from "@ts/state/settings.svelte.ts"

    import Theme from "@ts/state/theme.svelte.ts"

    const themeOptions = Theme.themes.map(theme => ({
        value: theme.id,
        label: theme.name
    }))
    const artworkOptions = [
        { value: "default", label: "Default" },
        { value: "disc", label: "Discs" },
        { value: "plush", label: "Plushy" }
    ]

    async function OnDebugButtonClick() {
        const { CreateDebugDump } = await import("@ts/core/debug.ts")
        const { CopyToClipboard } = await import("@ui/popup/state.svelte.ts")

        const dump = await CreateDebugDump()
        CopyToClipboard(dump)
    }

    $effect(() => {
        Theme.SetTheme(Theme.current.id)
    })
</script>

{#snippet settingInfo(text: string, description?: string)}
    <div class="info">
        <h1>{text}</h1>
        {#if description}
            <p class="sub-text">{description}</p>
        {/if}
    </div>
{/snippet}



<div id="settings">
    <div class="setting">
        {@render settingInfo("Theme")}
        <SelectMenu
            --width="clamp(150px, 20vw, 300px)"
            value={Theme.current.id}
            options={themeOptions}
        />
    </div>
    <div class="setting">
        {@render settingInfo("Use Original Language", "Shows title and artist names of songs in their original language.")}
        <Toggle bind:value={Settings.useOriginalLanguage}/>
    </div>
    <div class="setting">
        {@render settingInfo("Artwork", "Preferred Artwork for songs without a custom one")}
        <SelectMenu
            --width="clamp(150px, 20vw, 300px)"
            bind:value={Settings.preferredArtwork}
            options={artworkOptions}
        />
    </div>
</div>

<style>
    #settings {
        position: relative;
        --gap: clamp(1rem, 2vw, 2rem);

        display: flex;
        flex-direction: column;
        overflow-y: auto;
        gap: var(--gap);

        padding: var(--gap);
    }

    .setting {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-rows: auto;
        gap: 1em;

        align-items: center;
    }

    .info {
        display: flex;
        flex-direction: column;
        gap: 0.2em;

        max-width: 80%;

        h1 {
            font-size: 0.9rem;
        }
        p {
            font-size: 0.8rem;
        }
    }
</style>