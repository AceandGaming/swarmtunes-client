;(() => {
    const known = ["library", "settings", "about", "setlists", "mediaview"]
    if (known.includes(location.pathname.split("/")[1])) return

    const api = __API_BASE__
    const cacheMarker = __CACHE_MARKER__
    window.__swarmtunesPrefetch = { responses: Object.create(null) }
    const responses = window.__swarmtunesPrefetch.responses

    const idsQuery = ids => {
        const params = new URLSearchParams()
        for (const id of ids) params.append("id", id)
        params.set("limit", "100")
        return params.toString()
    }

    const json = path => {
        const promise = fetch(api + path, { credentials: "include", priority: "high" }).then(
            response => {
                if (!response.ok) throw new Error("prefetch failed " + response.status)
                return response.json()
            }
        )
        promise.catch(() => {})
        responses[path] = promise
        return promise
    }

    let hasPersistentCache = false
    try {
        hasPersistentCache = !!localStorage.getItem(cacheMarker)
    } catch {}

    const homePath = "/home?originalType=collection"
    const homePromise = json(homePath).then(home => {
        if (hasPersistentCache) return home
        const collectionIds = [].concat(
            home.setlists || [],
            home.discs || [],
            home.recentlyPlayed || [],
            home.originals || []
        )
        if (collectionIds.length > 0 && collectionIds.length <= 100) {
            json("/collections/?" + idsQuery(collectionIds))
        }
        return home
    })

    // Consumers awaiting the home path wait until the follow-up collection
    // prefetch has also been registered, avoiding a race/double fetch.
    responses[homePath] = homePromise
    window.__swarmtunesPrefetch.ready = homePromise.catch(() => {})
})()
