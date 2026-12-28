import { isTauri } from "@ts/utils/tauri"

const SERVER_URL = import.meta.env.VITE_API_URL
const API_VERSION = 2

export const API_URL = `${SERVER_URL}/v${API_VERSION}`
export const V1_API_URL = `${SERVER_URL}/v1`

export class HttpError extends Error {
    constructor(
        public code: string,
        message: string,
        public details?: any,
        public status?: number
    ) {
        super(message)
        this.name = "HttpError"
    }
}

export async function Fetch(
    url: string,
    init?: RequestInit,
    authenticated: boolean = false
): Promise<Response> {
    const method = (init?.method ?? "GET").toUpperCase()

    if (isTauri() && (authenticated || method !== "GET")) {
        const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http")

        const absoluteUrl = new URL(url, window.location.href).href
        return await tauriFetch(absoluteUrl, init)
    }

    return await fetch(url, init)
}

type PrefetchState = {
    responses?: Record<string, Promise<any>>
    ready?: Promise<any>
}

declare global {
    interface Window {
        __swarmtunesPrefetch?: PrefetchState
    }
}

async function TakePrefetchedJson(url: string): Promise<{ data: any } | undefined> {
    const responses =
        typeof window !== "undefined" ? window.__swarmtunesPrefetch?.responses : undefined
    const promise = responses?.[url]
    if (!promise) {
        return undefined
    }
    try {
        return { data: await promise }
    } finally {
        if (responses[url] === promise) {
            delete responses[url]
        }
    }
}

export function IdsQuery(ids: string[]) {
    const params = new URLSearchParams()
    for (const id of ids) {
        params.append("id", id)
    }
    params.set("limit", "100")
    return params.toString()
}

async function FetchJson(
    url: string,
    method: string = "GET",
    body?: any,
    authenticated: boolean = false
): Promise<any> {
    if (!url.startsWith("/")) {
        url = `/${url}`
    }

    if (method === "GET" && !authenticated) {
        try {
            const prefetched = await TakePrefetchedJson(url)
            if (prefetched) {
                return prefetched.data
            }
        } catch {
            // The inline prefetch failed; fall back to a normal request.
        }
    }

    const init: RequestInit = {
        method,
        credentials: "include"
    }

    if (body !== undefined) {
        init.headers = {
            "Content-Type": "application/json"
        }
        init.body = JSON.stringify(body)
    }

    const response = await Fetch(`${API_URL}${url}`, init, authenticated)

    if (response.status == 204) {
        return
    }

    let json
    try {
        json = await response.json()
    } catch (e) {
        throw new HttpError("UNKNOWN_ERROR", "An Unknown error occurred", e, response.status)
    }

    if (response.ok) {
        return json
    }

    if ("error" in json) {
        throw new HttpError(
            json.error.code,
            json.error.message,
            json.error.details,
            response.status
        )
    }
    throw new HttpError("UNKNOWN_ERROR", "An Unknown error occurred", json, response.status)
}

export function Get(url: string, options: { auth?: boolean } = {}) {
    return FetchJson(url, "GET", undefined, options.auth ?? false)
}

export function Post(url: string, data: any) {
    return FetchJson(url, "POST", data)
}
export function Delete(url: string) {
    return FetchJson(url, "DELETE")
}

export function Put(url: string, data: any) {
    return FetchJson(url, "PUT", data)
}
export function Patch(url: string, data: any) {
    return FetchJson(url, "PATCH", data)
}
