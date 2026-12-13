<script lang="ts">
    import PlaylistStore from "@ts/features/playlist/store.svelte.ts"
    import ItemCards from "@ui/components/item-cards.svelte"
    import { auth } from "@ts/state/auth.svelte.ts"
    import { ShowLogin, CreatePlaylist } from "@ui/popup/state.svelte.ts"
    import { session } from "@ts/state/session.svelte.ts";
    import ErrorScreen from "@ui/components/error-screen.svelte"
    import type { Playlist } from "@ts/features/playlist/model"
    import PlaylistProvider from "@ts/features/playlist/provider"

    let order = $state("userOrder")
    let canReorder = $derived(order == "userOrder")

    const items: Playlist[] = $derived.by(() => {
        const playlists = [...PlaylistStore.GetAll()]

        if (order === "title") {
            playlists.sort((a, b) => a.title.localeCompare(b.title))
        } 
        else if (order === "date") {
            playlists.sort((a, b) => b.dateCreated.getTime() - a.dateCreated.getTime())
        } 
        else if (order === "duration") {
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
                <select bind:value={order} >
                    <option value="userOrder">Default</option>
                    <option value="title">Title</option>
                    <option value="date">Date Created</option>
                    <option value="duration">Duration</option>
                </select>
            </div>
            
            <ItemCards {items} grid={true} onReorder={canReorder ? OnReorder : undefined} />
        {/if}
    {:else}
        <ErrorScreen title="Login Required" >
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

    button {
        width: 140px;
        margin-bottom: 20px;
    }

    .loading-text {
        margin: 20px auto;
    }

    @media (max-width: 600px) {
        #playlists-tab {
            padding: 10px;
        }
        button {
            margin: 20px auto;
            padding: 5px 8px;
        }
    }
</style>