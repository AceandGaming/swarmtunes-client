<script lang="ts">
    import type { Color } from "colorthief"
    import ColourCache from "@ts/core/colour-cache"

    interface WithCover {
        GetArtwork(size: "tiny" | "small" | "medium" | "large" | "extra"): string | undefined
    }

    let {
        item,
        lazy = true,
        priority = "auto",
        colour = $bindable(),
        loading = $bindable(true),
        sizes = "auto",
        extractColour = false,
        onLoaded,
        onFailed
    }: {
        item?: WithCover
        lazy?: boolean
        sizes?: string
        colour?: Color
        loading?: boolean
        priority?: "auto" | "high" | "low"
        extractColour?: boolean
        onLoaded?: () => void
        onFailed?: () => void
    } = $props()

    let img: HTMLImageElement

    let imageSrcs:
        | {
              tiny: string
              small: string
              medium: string
              large: string
              extra: string
          }
        | undefined = $derived.by(() => {
        if (!item) {
            return undefined
        }

        const tiny = item.GetArtwork("tiny")
        const small = item.GetArtwork("small")
        const medium = item.GetArtwork("medium")
        const large = item.GetArtwork("large")
        const extra = item.GetArtwork("extra")

        if (!(tiny && small && medium && extra && large)) {
            return undefined
        }

        return {
            tiny,
            small,
            medium,
            extra,
            large
        }
    })

    let backgroundColour: string | undefined = $derived.by(() => {
        if (!colour) {
            return undefined
        }

        const hsl = colour.hsl()
        return `hsl(${hsl.h} ${hsl.s}% ${Math.max(hsl.l - 20, 0)}%)`
    })

    function ScheduleColour() {
        if (!imageSrcs || !img) {
            return
        }
        const src = img.currentSrc
        const extract = () => {
            ColourCache.GetColour(src, img)
                .then(c => (colour = c))
                .catch(() => {})
        }
        setTimeout(() => {
            const idle = (window as any).requestIdleCallback
            if (idle) {
                idle(extract, { timeout: 1000 })
            } else {
                extract()
            }
        }, 100)
    }
    function OnLoad() {
        loading = false
        if (extractColour) {
            ScheduleColour()
        }
        onLoaded?.()
    }
    function OnError() {
        loading = false
        onFailed?.()
    }
</script>

<img
    class="cover"
    loading={lazy ? "lazy" : "eager"}
    fetchpriority={priority}
    src={imageSrcs
        ? imageSrcs.medium
        : "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"}
    srcset={imageSrcs
        ? [
              `${imageSrcs.tiny} 64w`,
              `${imageSrcs.small} 160w`,
              `${imageSrcs.medium} 256w`,
              `${imageSrcs.large} 512w`,
              `${imageSrcs.extra} 1024w`
          ].join(", ")
        : undefined}
    sizes={sizes}
    crossorigin="anonymous"
    alt=""
    class:loading={loading}
    style={backgroundColour ? `--colour: ${backgroundColour}` : ""}
    onload={OnLoad}
    onerror={OnError}
    bind:this={img}
/>

<style>
    img {
        position: relative;
        aspect-ratio: 1;

        display: block;
        border-radius: max(8px, 5%);
        background-color: var(--colour, var(--colour-surface-alt));
        background-image: url("/images/no-song.svg");

        object-fit: cover;

        width: var(--size, auto);
        height: var(--size, auto);
    }
    img.loading {
        background: var(--colour, var(--colour-surface-alt))
            linear-gradient(
                -60deg,
                transparent 0%,
                transparent 20%,
                #ffffff20 50%,
                transparent 80%,
                transparent 100%
            );
        background-size: 1000% 100%;
        animation: move 2s linear infinite;
    }

    @keyframes move {
        from {
            background-position: 0% 0%;
        }

        to {
            background-position: 100% 100%;
        }
    }
</style>
