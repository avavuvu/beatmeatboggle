import type { Config } from "@netlify/functions"
import { and, eq, inArray, isNotNull, isNull, notInArray } from "drizzle-orm"
import { db } from "../../db"
import { accounts } from "../../db/schema"
import { fetchPatreonSyncData } from "../../src/lib/server/patreon"

export default async function syncPatrons(): Promise<Response> {
    let paidIds: string[]
    let emailsByPatreonId: Map<string, string>
    try {
        ;({ paidIds, emailsByPatreonId } = await fetchPatreonSyncData())
    } catch (error) {
        console.error("syncPatrons failed to fetch members", error)
        return new Response("Patreon sync failed", { status: 500 })
    }

    await db
        .update(accounts)
        .set({ tier: "paid" })
        .where(inArray(accounts.patreonUserId, paidIds))

    await db
        .update(accounts)
        .set({ tier: "free" })
        .where(
            and(
                isNotNull(accounts.patreonUserId),
                notInArray(accounts.patreonUserId, paidIds)
            )
        )

    const missingEmail = await db
        .select({ playerId: accounts.playerId, patreonUserId: accounts.patreonUserId })
        .from(accounts)
        .where(and(isNotNull(accounts.patreonUserId), isNull(accounts.email)))

    for (const row of missingEmail) {
        const email = row.patreonUserId ? emailsByPatreonId.get(row.patreonUserId) : undefined
        if (!email) continue
        try {
            await db
                .update(accounts)
                .set({ email })
                .where(and(eq(accounts.playerId, row.playerId), isNull(accounts.email)))
        } catch {}
    }

    return new Response("OK", { status: 200 })
}

export const config: Config = {
    schedule: "30 14 * * *",
}
