import { and, asc, desc, eq, gt, lt } from "drizzle-orm"
import { db } from "../../../db"
import { boards } from "../../../db/schema"
import type { DayStats } from "../stats/types"
import { getGameDateKey, getPreviousGameDateKey } from "./gameDate"
import { getDayScores } from "./scores"
import { getDayWordStats } from "./words"

export const PUBLIC_STATS_HEADERS = {
    "netlify-cdn-cache-control":
        "public, durable, s-maxage=86400, stale-while-revalidate=3600",
    "netlify-cache-tag": "stats-page",
}

export const getDayStats = async (
    dateKey: string
): Promise<DayStats | null> => {
    const todayKey = getGameDateKey()
    const yesterdayKey = getPreviousGameDateKey()

    const [{ words }, scores, [board], [previous], [next]] = await Promise.all([
        getDayWordStats(dateKey),
        getDayScores(dateKey),
        db
            .select({
                size: boards.size,
                letters: boards.letters,
                seedWord: boards.seedWord,
            })
            .from(boards)
            .where(eq(boards.dateKey, dateKey)),
        db
            .select({ dateKey: boards.dateKey })
            .from(boards)
            .where(lt(boards.dateKey, dateKey))
            .orderBy(desc(boards.dateKey))
            .limit(1),
        db
            .select({ dateKey: boards.dateKey })
            .from(boards)
            .where(and(gt(boards.dateKey, dateKey), lt(boards.dateKey, todayKey)))
            .orderBy(asc(boards.dateKey))
            .limit(1),
    ])

    if (!board || words.length === 0) {
        return null
    }

    return {
        dateKey,
        size: board.size,
        letters: board.letters,
        seedWord: board.seedWord,
        words,
        scores,
        previousHref: previous ? `/stats/${previous.dateKey}` : null,
        nextHref: next
            ? next.dateKey === yesterdayKey
                ? "/stats"
                : `/stats/${next.dateKey}`
            : null,
    }
}
