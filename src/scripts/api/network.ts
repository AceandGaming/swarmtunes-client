import { isTauri } from "@tauri-apps/api/core"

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

async function FetchJson(
    url: string,
    method: string = "GET",
    body?: any,
    authenticated: boolean = false
): Promise<any> {
    if (!url.startsWith("/")) {
        url = `/${url}`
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
