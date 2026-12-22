import type { NeonQueryFunction } from "@neondatabase/serverless"
import { purgeCache } from "@netlify/functions"
import { and, eq, inArray } from "drizzle-orm"
import { db, sql as neonSql } from "../../../../db"
import { wrapped } from "../../../../db/schema"
import { PLAYER_IDS_SINCE } from "../../wrapped/days"
import { WRAPPED_YEAR, YEAR_END } from "../../wrapped/types"

type Sql = NeonQueryFunction<false, false>

export const ON_DEMAND_MAX_DAYS = 30

export const wrappedCacheTag = (subject: string) => `wrapped-${subject}`

export const playerWrappedDates = async (sql: Sql, playerId: string): Promise<string[]> => {
    const rows = await sql`
        select distinct date_key from player_words
        where player_id = ${playerId} and mode = 'daily'
            and date_key >= ${PLAYER_IDS_SINCE} and date_key < ${YEAR_END}
    `
    return rows.map((row) => row.date_key)
}

export const refreshWrappedAfterMerge = async (
    accountPlayerId: string,
    browserPlayerId: string
): Promise<void> => {
    const dates = await playerWrappedDates(neonSql, accountPlayerId)
    const subjects =
        dates.length <= ON_DEMAND_MAX_DAYS ? [accountPlayerId, browserPlayerId] : [browserPlayerId]

    await db
        .delete(wrapped)
        .where(and(eq(wrapped.year, WRAPPED_YEAR), inArray(wrapped.subject, subjects)))

    try {
        await purgeCache({ tags: subjects.map(wrappedCacheTag) })
    } catch (error) {
        console.error("wrapped cache purge failed", error)
    }
}
