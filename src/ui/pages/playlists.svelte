<script lang="ts">
    import PlaylistStore from "@ts/features/playlist/store.svelte.ts"
    import ItemCards from "@ui/components/item-cards.svelte"
    import { auth } from "@ts/state/auth.svelte.ts"
    import { ShowLogin, CreatePlaylist } from "@ui/popup/state.svelte.ts"
    import { session } from "@ts/state/session.svelte.ts";
    import ErrorScreen from "@ui/components/error-screen.svelte"
    import type { Playlist } from "@ts/features/playlist/model"

    let order = $state("userOrder")

    const items: Playlist[] = $derived.by(() => {
        const playlists = [...PlaylistStore.GetAll()]

        if (order === "title") {
            playlists.sort((a, b) => a.displayTitle.localeCompare(b.displayTitle))
        } else if (order === "dateCreated") {
            playlists.sort((a, b) => a.dateCreated.getTime() - b.dateCreated.getTime())
        }
        
        return playlists
    })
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
                    <option value="dateCreated">Date Created</option>
                </select>
            </div>
            
            <ItemCards {items} grid={true} />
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