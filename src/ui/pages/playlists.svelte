<script lang="ts">
    import PlaylistStore from "@ts/features/playlist/store.svelte.ts"
    import ItemCards from "@ui/components/item-cards.svelte"
    import { auth } from "@ts/state/auth.svelte.ts"
    import { ShowLogin, CreatePlaylist } from "@ui/popup/state.svelte.ts"
    import { session } from "@ts/state/session.svelte.ts"
    import ErrorScreen from "@ui/components/error-screen.svelte"
    import type { Playlist } from "@ts/features/playlist/model"
    import PlaylistProvider from "@ts/features/playlist/provider"
    import { IconArrowsSort } from "@tabler/icons-svelte-runes"
    import SelectMenu from "@ui/components/select-menu.svelte"

    const sortOptions = [
        { value: "userOrder", label: "Custom" },
        { value: "title", label: "Title" },
        { value: "date", label: "Date Created" },
        { value: "duration", label: "Duration" }
    ]

    let order = $state("userOrder")
    let canReorder = $derived(order == "userOrder")

    const items: Playlist[] = $derived.by(() => {
        const playlists = [...PlaylistStore.GetAll()]

        if (order === "title") {
            playlists.sort((a, b) => a.title.localeCompare(b.title))
        } else if (order === "date") {
            playlists.sort((a, b) => b.dateCreated.getTime() - a.dateCreated.getTime())
        } else if (order === "duration") {
            playlists.sort((a, b) => b.seconds - a.seconds)
        }

        return playlists
    })

    async function OnReorder(newOrder: Playlist[]) {
        PlaylistProvider.ReorderPlaylists(newOrder.map(p => p.id))
    }
</script>

<div id="playlists-tab">
    {#if auth.loggedIn}
        {#if session.loading}
            <div class="loading-text"></div>
        {:else}
            <div class="buttons">
                <button onclick={() => CreatePlaylist()}>Create Playlist</button>
                <SelectMenu
                    bind:value={order}
                    options={sortOptions}
                    icon={IconArrowsSort}
                    placeholder="Sort"
                />
            </div>

            <ItemCards items={items} grid={true} onReorder={canReorder ? OnReorder : undefined} />
        {/if}
    {:else}
        <ErrorScreen title="Login Required">
            <button onclick={() => ShowLogin()}>Login</button>
        </ErrorScreen>
    {/if}
</div>

<style>
    #playlists-tab {
        display: flex;
        flex-direction: column;
        padding: 20px;
        overflow-y: auto;
    }

    .buttons {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;

        margin-bottom: 20px;
    }
    .buttons > button {
        width: 140px;
    }

    .loading-text {
        margin: 20px auto;
    }

    @media (max-width: 600px) {
        #playlists-tab {
            padding: 10px;
        }
        .buttons > button {
            padding: 5px 8px;
        }
    }
</style>
