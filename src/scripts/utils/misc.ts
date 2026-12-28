import { quintOut } from "svelte/easing"
import type { AnimationConfig, FlipParams } from "svelte/animate"
import type { Song } from "@ts/features/song/model"
import ColourCache from "@ts/core/colour-cache"
import type { Color } from "colorthief"
import type { Collection } from "@ts/features/collection/model"
import SongProvider from "@ts/features/song/provider"

export function flipNoScale(
    node: Element,
    { from, to }: { from: DOMRect; to: DOMRect },
    params: FlipParams = {}
): AnimationConfig {
    const dx = from.left - to.left
    const dy = from.top - to.top

    const d = Math.sqrt(dx * dx + dy * dy)

    return {
        delay: params.delay ?? 0,
        duration:
            typeof params.duration === "function"
                ? params.duration(d)
                : (params.duration ?? d * 120),
        easing: params.easing ?? quintOut,

        css: (t, u) => `
            transform: translate(${u * dx}px, ${u * dy}px);
        `
    }
}

export function GetKeys<T extends object>(obj: T): (keyof T)[] {
    return Object.keys(obj) as (keyof T)[]
}

export async function GetSongColour(song: Song) {
    const src = song.GetArtwork("small")
    if (!src) {
        return undefined
    }
    return await ColourCache.GetColour(src)
}

export function FormatDuration(seconds: number, compact = false) {
    if (!isFinite(seconds)) {
        return "0:00"
    }

    const negative = seconds < 0
    const absSeconds = Math.abs(seconds)

    const hours = Math.floor(absSeconds / 3600)
    const minutes = Math.floor((absSeconds % 3600) / 60)
    const secs = Math.floor(absSeconds % 60)

    if (compact && hours === 0) {
        return `${negative ? "-" : ""}${minutes}:${secs.toString().padStart(2, "0")}`
    }

    if (hours >= 24) {
        const days = Math.floor(hours / 24)
        const remainingHours = hours % 24
        return `${negative ? "-" : ""}${days}d ${remainingHours}h`
    }
    if (hours > 0) {
        return `${negative ? "-" : ""}${hours}h ${minutes.toString().padStart(2, "0")}m`
    }

    return `${negative ? "-" : ""}${minutes}m ${secs}s`
}
export function ColourCss(
    colour: Color,
    func?: (h: number, s: number, l: number) => [number, number, number]
) {
    let { h, s, l } = colour.hsl()
    if (func) {
        ;[h, s, l] = func(h, s, l)
    }
    return `hsl(${h}, ${s}%, ${l}%)`
}

export async function GetAllSongsOfCollections(collections: Collection[]) {
    const ids = (
        await Promise.all(
            collections.map(async collection => {
                await collection.LoadSongs()
                return collection.GetSongIds()
            })
        )
    ).flat()

    const songs = await SongProvider.GetMany(ids, true)

    return songs
}

export function RandomFrom<t>(input: t[]): t {
    return input[Math.floor(Math.random() * input.length)]
}

export function Capitalize(text: string) {
    return text.charAt(0).toUpperCase() + text.slice(1)
}
