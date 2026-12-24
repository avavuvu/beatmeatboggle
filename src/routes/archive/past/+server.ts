import { json } from "@sveltejs/kit"
import type { RequestHandler } from "./$types"
import { getAllDateKeys } from "$lib/server/archive"
import { getGameDateKey } from "$lib/server/gameDate"

export const GET: RequestHandler = async () => {
    const currentMonthStart = `${getGameDateKey().slice(0, 7)}-01`
    const dateKeys = await getAllDateKeys()
    const dates = dateKeys.filter((d) => d < currentMonthStart)

    return json(
        { dates },
        {
            headers: {
                "cache-control": "public, max-age=3600",
            },
        }
    )
}
