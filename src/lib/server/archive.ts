import { desc } from "drizzle-orm"
import { db } from "../../../db"
import { avasWords } from "../../../db/schema"

let cachedDateKeys: string[] | null = null
let cachedAt = 0

export const getAllDateKeys = async (): Promise<string[]> => {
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
