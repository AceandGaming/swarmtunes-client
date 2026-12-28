<script lang="ts" module>
    type MarkupType = "italic" | "bold" | "plain"

    type TextNode = {
        type: "text"
        text: string
    }
    type EmoteNode = {
        type: "emote"
        emote: Promise<EmoteType | undefined>
    }
    type MarkupNode = TextNode | EmoteNode

    type MarkupSegment = {
        type: MarkupType
        nodes: MarkupNode[]
    }
</script>

<script lang="ts">
    import { GetEmoteByName } from "@ts/emotes"
    import type { Emote as EmoteType } from "@ts/api/external/7tv"
    import Emote from "@ui/components/emote.svelte"

    const { content }: { content: string } = $props()

    const markup: MarkupSegment[] = $derived.by(() => {
        if (!/[*_:]/.test(content)) {
            return [{ type: "plain", nodes: [{ type: "text", text: content }] }]
        }

        const markup: MarkupSegment[] = []
        let buffer = ""
        let type: MarkupType = "plain"

        function Segment(): MarkupSegment {
            let segment = markup[markup.length - 1]
            if (segment?.type !== type) {
                segment = { type, nodes: [] }
                markup.push(segment)
            }
            return segment
        }

        function Pop() {
            if (buffer.length === 0) {
                return
            }
            Segment().nodes.push({ type: "text", text: buffer })
            buffer = ""
        }

        function PushEmote(emote: Promise<EmoteType | undefined>) {
            Pop()
            Segment().nodes.push({ type: "emote", emote })
        }

        for (let i = 0; i < content.length; i++) {
            const char = content[i]
            const prev = content[i - 1]

            const isWordBoundaryBefore = i === 0 || /\s/.test(prev)

            if (char === "*" && type !== "italic" && isWordBoundaryBefore) {
                const end = content.indexOf("*", i + 1)

                if (
                    end !== -1 &&
                    end > i + 1 &&
                    (end === content.length - 1 || /\s/.test(content[end + 1]))
                ) {
                    Pop()
                    type = type === "plain" ? "bold" : "plain"
                    continue
                }
            }

            if (char === "_" && type !== "bold" && isWordBoundaryBefore) {
                const end = content.indexOf("_", i + 1)

                if (
                    end !== -1 &&
                    end > i + 1 &&
                    (end === content.length - 1 || /\s/.test(content[end + 1]))
                ) {
                    Pop()
                    type = type === "plain" ? "italic" : "plain"
                    continue
                }
            }

            if (char === ":" && isWordBoundaryBefore) {
                let end = i + 1
                while (end < content.length && !/\s/.test(content[end])) {
                    end++
                }

                const emote = GetEmoteByName(content.slice(i + 1, end))
                if (end > i + 2) {
                    PushEmote(emote)
                    i = end - 1
                    continue
                }
            }

            buffer += char
        }

        Pop()

        return markup
    })
</script>

{#snippet inline(nodes: MarkupNode[])}
    {#each nodes as node}
        {#if node.type === "emote"}
            {#await node.emote then emote}
                {#if emote}
                    <Emote emote={emote} />
                {/if}
            {/await}
        {:else}
            {node.text}
        {/if}
    {/each}
{/snippet}

{#each markup as segment}
    {#if segment.type === "bold"}
        <b>{@render inline(segment.nodes)}</b>
    {:else if segment.type === "italic"}
        <i>{@render inline(segment.nodes)}</i>
    {:else}
        {@render inline(segment.nodes)}
    {/if}
{/each}
