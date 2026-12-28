/* eslint-disable svelte/prefer-svelte-reactivity */
import { IconLayoutGrid, IconWorld, IconSettings } from "@tabler/icons-svelte-runes"
import type { Component } from "svelte"
import { isTauri } from "@tauri-apps/api/core"
import type { openUrl as openUrlT } from "@tauri-apps/plugin-opener"

let openUrl: typeof openUrlT
if (isTauri()) {
    openUrl = (await import("@tauri-apps/plugin-opener")).openUrl
}

export type Page = {
    name: string
    icon?: Component
    import: () => Promise<{ default: any }>
    label: string
    hidden: boolean
}

const pages: { [key: string]: Page } = {}
function AddPage(page: Page) {
    pages[page.name] = page
}

AddPage({
    name: "library",
    icon: IconLayoutGrid,
    import: () => import("@ui/pages/playlists.svelte"),
    label: "Playlists",
    hidden: false
})
AddPage({
    name: "home",
    icon: IconWorld,
    import: () => import("@ui/pages/home/ui.svelte"),
    label: "Home",
    hidden: false
})
AddPage({
    name: "settings",
    icon: IconSettings,
    import: () => import("@ui/pages/settings.svelte"),
    label: "Settings",
    hidden: false
})
AddPage({
    name: "about",
    import: () => import("@ui/pages/credits.svelte"),
    label: "Credits",
    hidden: true
})
AddPage({
    name: "setlists",
    import: () => import("@ui/pages/setlists.svelte"),
    label: "Setlists",
    hidden: true
})
AddPage({
    name: "mediaview",
    import: () => import("@ui/pages/media-view.svelte"),
    label: "Media View",
    hidden: true
})

function UpdatePage(url: URL) {
    const name = url.pathname.split("/")[1]
    if (name in pages) {
        currentPage = pages[name]
    } else {
        console.warn(`Page ${name} not found`)
        currentPage = pages.home
    }
}

let currentPage: Page = $state(pages.home)

$effect.root(() => {
    $effect(() => {
        console.log(`Navigated to ${currentPage.label}`)

        const url = `/${currentPage.name}`
        if (url === new URL(location.href).pathname) {
            return
        }

        window.history.pushState({}, "", url)
    })
})
window.addEventListener("popstate", () => {
    UpdatePage(new URL(location.href))
})
{
    const url = new URL(location.href)
    if (url.pathname === "/mediaview") {
        url.pathname = "/home"
    }
    UpdatePage(url)
}

export const mediaviewPage = $state(pages.mediaview)

export default {
    get current() {
        return currentPage
    },
    get pages() {
        return pages
    },

    Navigate(href: string) {
        const currentUrl = new URL(location.href)

        const url = new URL(href, currentUrl)
        if (url.host != currentUrl.host) {
            if (isTauri()) {
                openUrl(url.href)
            } else {
                window.open(url.href, "_blank")
            }
            return
        }

        UpdatePage(url)
    },
    Goto(page: Page) {
        currentPage = page
    }
}
