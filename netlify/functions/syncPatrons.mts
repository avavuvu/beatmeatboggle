import type { Config } from "@netlify/functions"
import { and, inArray, isNotNull, notInArray } from "drizzle-orm"
import { db } from "../../db"
import { accounts } from "../../db/schema"
import { fetchPaidPatreonUserIds } from "../../src/lib/server/patreon"

export default async function syncPatrons(): Promise<Response> {
    let paidIds: string[]
    try {
        paidIds = await fetchPaidPatreonUserIds()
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

    return new Response("OK", { status: 200 })
}

export const config: Config = {
    schedule: "30 14 * * *",
}
