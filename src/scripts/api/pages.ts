import { Get } from "./network"

export async function GetDiscoverPage() {
    const json = await Get("/discover-ids")
    return {
        setlists: json.setlists as id[],
        discs: json.discs as id[],
        originals: json.originals as id[],
        mashups: json.mashups as id[]
    }
}

export type HomePageContent = {
    hydrated?: boolean
    recentlyPlayed: id[] | any[]
    setlists: id[] | any[]
    discs: id[] | any[]
    originals: id[] | any[]
    mashups: id[] | any[]
}

export async function GetHomePage(): Promise<HomePageContent> {
    const cached = typeof window !== "undefined" ? window.__swarmtunesPrefetch?.homeData : undefined
    const json = cached ?? (await Get("/home?originalType=collection&hydrate=true"))
    return {
        hydrated: json.hydrated as boolean | undefined,
        recentlyPlayed: json.recentlyPlayed,
        setlists: json.setlists,
        discs: json.discs,
        originals: json.originals,
        mashups: json.mashups
    }
}
