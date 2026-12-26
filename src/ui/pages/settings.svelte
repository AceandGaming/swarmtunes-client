<script lang="ts">
    import { isTauri } from "@tauri-apps/api/core"
    import Toggle from "@ui/components/toggle.svelte"
    import SelectMenu from "@ui/components/select-menu.svelte"
    import Settings from "@ts/state/settings.svelte.ts"
    import Device from "@ts/environment/device.svelte.ts"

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
            bind:value={Theme.currentId}
            options={themeOptions}
        />
    </div>
    <div class="setting">
        {@render settingInfo(
            "Use Original Language",
            "Shows title and artist names of songs in their original language."
        )}
        <Toggle bind:value={Settings.useOriginalLanguage} />
    </div>
    <div class="setting">
        {@render settingInfo("Artwork", "Preferred Artwork for songs without a custom one")}
        <SelectMenu
            --width="clamp(150px, 20vw, 300px)"
            bind:value={Settings.preferredArtwork}
            options={artworkOptions}
        />
    </div>
    {#if isTauri() && !Device.behavesMobile}
        <div class="setting">
            {@render settingInfo(
                "Discord Rich Presence",
                "Show the currently playing song as your Discord status."
            )}
            <Toggle bind:value={Settings.discordIpc} />
        </div>
        <div class="setting">
            {@render settingInfo(
                "Close to Tray",
                "Keep Swarmtunes running in the system tray when the window is closed."
            )}
            <Toggle bind:value={Settings.closeToTray} />
        </div>
    {/if}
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
