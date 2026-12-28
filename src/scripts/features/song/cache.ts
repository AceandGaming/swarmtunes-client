import { Song, type SongDict } from "@ts/features/song/model"
import { CreateTieredCache } from "@ts/utils/tiered-cache"

const songCache = CreateTieredCache<Song, SongDict>(
    "song",
    song => song.ToDict(),
    dict => Song.FromDict(dict)
)

export default songCache
