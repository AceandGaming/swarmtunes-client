import { GetEmotesOfChannel, type Emote } from "@ts/api/external/7tv"

const CHANEL_IDS = [
    "01K1H87ZZVE92Y3Z37H3ES6BK8", //Swarmfm
    "01GN2QZDS0000BKRM8E4JJD3NV" //Vedal
]

const emotes: Map<string, Emote> = new Map()
let emotePromise: Promise<any> | undefined

function WaitForEmotes() {
    if (emotePromise) {
        return emotePromise
    }

    emotePromise = Promise.allSettled(
        CHANEL_IDS.map(async channelId => {
            const emotesOfChannel = await GetEmotesOfChannel(channelId)
            for (const emote of emotesOfChannel) {
                emotes.set(emote.name, emote)
            }
        })
    )

    return emotePromise
}

export async function GetEmoteByName(name: string): Promise<Emote | undefined> {
    await WaitForEmotes()
    return emotes.get(name)
}
export async function GetAllEmotes(): Promise<Emote[]> {
    await WaitForEmotes()
    return Array.from(emotes.values())
}
