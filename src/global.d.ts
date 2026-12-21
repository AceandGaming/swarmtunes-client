export declare global {
    type id = string
    type ItemArrays<T> = T extends unknown ? T[] : never

    var YT: any
    var onYouTubeIframeAPIReady: () => void

    interface Window {
        Debug: () => Promise<void>
    }
}
