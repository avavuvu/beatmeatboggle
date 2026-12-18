import type { RequestEvent } from "@sveltejs/kit"
import { db } from "../../../db"
import { avasWords, playerWords } from "../../../db/schema"
import { and, desc, eq, inArray } from "drizzle-orm"
import { toISODateKey } from "$lib/constants"

let cachedDateKeys: string[] | null = null
let cachedAt = 0

async function getAllDateKeys(): Promise<string[]> {
    const now = Date.now()
    if (cachedDateKeys && now - cachedAt < 60 * 60 * 1000) {
        return cachedDateKeys
    }

    const rows = await db
        .select({ dateKey: avasWords.dateKey })
        .from(avasWords)
        .orderBy(desc(avasWords.dateKey))

    cachedDateKeys = rows.map((r) => r.dateKey)
    cachedAt = now

    return cachedDateKeys
}

const getPlayedDates = async (playerId: string | undefined): Promise<string[]> => {
    if (!playerId) return []
    const rows = await db
        .selectDistinct({ dateKey: playerWords.dateKey })
        .from(playerWords)
        .where(
            and(
                eq(playerWords.playerId, playerId),
                inArray(playerWords.mode, ["daily", "archive"])
            )
        )
    return rows.map((row) => row.dateKey)
}

export const load = async ({ locals, url }: RequestEvent) => {
    const error = url.searchParams.get("error")
    const account = locals.account
    const tier = account?.tier ?? locals.pendingTier
    const fullName = account?.name ?? null
    const thumbUrl = null
    const HOUR = 60 * 60 * 1000
    const today = toISODateKey(new Date(Date.now() + 10 * HOUR))
    const tomorrow = toISODateKey(new Date(Date.now() + 10 * HOUR + 24 * HOUR))

    const [dateKeys, playedDates] = await Promise.all([
        getAllDateKeys(),
        getPlayedDates(account?.playerId),
    ])

    return {
        account,
        tier,
        fullName,
        thumbUrl,
        error,
        playedDates,
        dates: dateKeys
            .filter((d) => d !== today)
            .filter((d) => d !== tomorrow),
    }
}
