import {
    Login as NetLogin,
    Signup as NetSignup,
    GetMe as NetGetMe,
    Logout as NetLogout
} from "@ts/api/auth"
import type { User } from "@ts/api/auth"

const AUTH_HINT_MAX_AGE = 60 * 60 * 24 * 30

function HasAuthHint() {
    return document.cookie.split(";").some(cookie => cookie.trim() === `hasSession=1`)
}

function SetAuthHint() {
    const secure = location.protocol === "https:" ? "; secure" : ""
    document.cookie = `hasSession=1; max-age=${AUTH_HINT_MAX_AGE}; path=/; samesite=lax${secure}`
}

function ClearAuthHint() {
    const secure = location.protocol === "https:" ? "; secure" : ""
    document.cookie = `hasSession=; max-age=0; path=/; samesite=lax${secure}`
}

let user: User | undefined = $state()
let initialized = $state(false)

export const auth = {
    get user() {
        return user
    },
    get loggedIn() {
        return user !== undefined
    },
    get admin() {
        return user?.role === "admin"
    },
    get initialized() {
        return initialized
    }
}

export async function Login(username: string, password: string) {
    user = await NetLogin(username, password)
    SetAuthHint()

    return user
}
export async function Signup(username: string, password: string) {
    user = await NetSignup(username, password)
    SetAuthHint()

    return user
}
export async function Logout() {
    await NetLogout()
    ClearAuthHint()
    user = undefined
}

export async function Initialize() {
    if (initialized) {
        console.warn("Already initialized")
        return
    }

    if (!HasAuthHint()) {
        user = undefined
        initialized = true
        return
    }

    try {
        user = await NetGetMe()
        SetAuthHint()
    } catch {
        ClearAuthHint()
        user = undefined
    }

    initialized = true
}
