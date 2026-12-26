export declare global {
    type id = string
    type ItemArrays<T> = T extends unknown ? T[] : never

    interface Window {
        Debug: () => Promise<void>
    }
}
