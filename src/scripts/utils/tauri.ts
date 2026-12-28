export function isTauri(): boolean {
    return typeof window !== "undefined" && !!(globalThis as any).isTauri
}
