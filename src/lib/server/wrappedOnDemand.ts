import { and, eq } from "drizzle-orm"
import { db, sql } from "../../../db"
import { wrapped } from "../../../db/schema"
import { buildOnePlayer } from "./wrappedBuild"
import { ON_DEMAND_MAX_DAYS } from "./wrappedCache"
import staticData from "../wrapped/static.json"
import { WRAPPED_YEAR, type StaticWrapped, type Wrapped } from "../wrapped/types"

export const ensureWrapped = async (playerId: string): Promise<Wrapped | null> => {
    const [row] = await db
        .select({ data: wrapped.data })
        .from(wrapped)
        .where(and(eq(wrapped.year, WRAPPED_YEAR), eq(wrapped.subject, playerId)))

    if (row) return row.data as Wrapped

    const built = await buildOnePlayer(sql, playerId, staticData as StaticWrapped, ON_DEMAND_MAX_DAYS)
    if (!built) return null

    await db
        .insert(wrapped)
        .values({ year: WRAPPED_YEAR, subject: playerId, data: built })
        .onConflictDoNothing()

    return built
}
