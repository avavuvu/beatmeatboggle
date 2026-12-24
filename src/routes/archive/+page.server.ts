import type { RequestEvent } from "@sveltejs/kit"
import { db } from "../../../db"
import { avasWords, boards, playerWords } from "../../../db/schema"
import { and, asc, desc, eq, inArray, lte } from "drizzle-orm"
import { getAllDateKeys } from "$lib/server/archive"
import { getGameDateKey } from "$lib/server/gameDate"
import { loadDirtyWordsFromDisk } from "$lib/server/dictionary"
import { summariseHistory, type HistorySummary } from "$lib/server/record"

const getHistory = async (
    playerId: string | undefined,
    today: string
): Promise<HistorySummary | null> => {
    if (!playerId) return null

    const rows = await db
        .selectDistinctOn([playerWords.dateKey], {
            dateKey: playerWords.dateKey,
            words: playerWords.words,
            fairFight: playerWords.fairFight,
            mode: playerWords.mode,
            avasWords: avasWords.words,
            seedWord: boards.seedWord,
        })
        .from(playerWords)
        .innerJoin(avasWords, eq(avasWords.dateKey, playerWords.dateKey))
        .leftJoin(boards, eq(boards.dateKey, playerWords.dateKey))
        .where(
            and(
                eq(playerWords.playerId, playerId),
                inArray(playerWords.mode, ["daily", "archive"]),
                lte(playerWords.dateKey, today)
            )
        )
        .orderBy(
            desc(playerWords.dateKey),
            desc(playerWords.mode),
            asc(playerWords.createdAt)
        )

    await loadDirtyWordsFromDisk()
    return summariseHistory(
        rows.map((row) => ({
            ...row,
            mode: row.mode === "archive" ? "archive" : "daily",
        })),
        today
    )
}

export const load = async ({ locals, url }: RequestEvent) => {
    const error = url.searchParams.get("error")
    const account = locals.account
    const tier = account?.tier ?? locals.pendingTier
    const fullName = account?.name ?? null
    const today = getGameDateKey()
    const currentMonthStart = `${today.slice(0, 7)}-01`

    const [dateKeys, history] = await Promise.all([
        getAllDateKeys(),
        getHistory(account?.playerId, today),
    ])

    const pastMonths = new Set(
        dateKeys
            .filter((d) => d < currentMonthStart)
            .map((d) => d.slice(0, 7))
    )

    return {
        account,
        tier,
        fullName,
        error,
        today,
        history,
        dates: dateKeys.filter((d) => d >= currentMonthStart && d <= today),
        pastMonthCount: pastMonths.size,
    }
}
