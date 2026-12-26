<script lang="ts">
    import type { Color } from "colorthief"
    import ColourCache from "@ts/core/colour-cache"

    interface WithCover {
        GetArtwork(size: "small" | "medium" | "large"): string | undefined
    }

    let {
        item,
        lazy = true,
        colour = $bindable(),
        loading = $bindable(true),
    }: {
        item?: WithCover
        lazy?: boolean
        colour?: Color
        loading?: boolean
    } = $props()

    let img: HTMLImageElement

    let imageSrcs: {
        small: string
        medium: string
        large: string
    } | undefined = $derived.by(() => {
        if (!item) {
            return undefined
        }

        const small = item.GetArtwork("small")
        const medium = item.GetArtwork("medium")
        const large = item.GetArtwork("large")

        if (!(small && medium && large)) {
            return undefined
        }

        return {
            small, medium, large
        }
    })

    let backgroundColour: string | undefined = $derived.by(() => {
        if (!colour) {
            return undefined
        }

        const hsl = colour.hsl()
        return `hsl(${hsl.h} ${hsl.s}% ${Math.max(hsl.l - 20, 0)}%)`
    })

    function OnLoad() {
        loading = false

        if (imageSrcs && img) {
            ColourCache.GetColour(img.currentSrc, img).then(c => colour = c)
        }
    }
    function OnError() {
        loading = false
    }
</script>
<img
    class="cover"
    loading={lazy ? "lazy" : "eager"}
    
    src={imageSrcs ? imageSrcs.medium : "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"}
    srcset={imageSrcs ? [
        `${imageSrcs.small} 64w`,
        `${imageSrcs.medium} 256w`,
        `${imageSrcs.large} 1024w`
    ].join(", ") : undefined}
    sizes="auto"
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
