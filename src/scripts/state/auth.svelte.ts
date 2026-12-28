import {
    Login as NetLogin,
    Signup as NetSignup,
    GetMe as NetGetMe,
    Logout as NetLogout
} from "@ts/api/auth"
import type { User } from "@ts/api/auth"
import StoredValue from "@ts/utils/stored-value"

const hasSession = new StoredValue<boolean>("hasSession", false)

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

    hasSession.set(true)
    return user
}
export async function Signup(username: string, password: string) {
    user = await NetSignup(username, password)

    hasSession.set(true)
    return user
}
export async function Logout() {
    await NetLogout()

    hasSession.set(false)
    user = undefined
} 

export async function Initialize() {
    if (initialized) {
        console.warn("Already initialized")
        return
    }

    if (!hasSession.get()) {
        user = undefined
        initialized = true
        return
    }

    try {
        user = await NetGetMe()
        hasSession.set(true)
    } catch {
        hasSession.set(false)
        user = undefined
    }

    initialized = true
}
