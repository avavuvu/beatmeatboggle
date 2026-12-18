import { eq } from "drizzle-orm"
import type { RequestEvent } from "@sveltejs/kit"
import { db } from "../../../../db"
import { accounts } from "../../../../db/schema"
import { parseUnsubscribeToken } from "$lib/server/session"

export const POST = async ({ url }: RequestEvent) => {
    const playerId = parseUnsubscribeToken(url.searchParams.get("token"))
    if (playerId === null) {
        return new Response("Invalid token", { status: 400 })
    }

    await db
        .update(accounts)
        .set({ marketingOptIn: false })
        .where(eq(accounts.playerId, playerId))

    return new Response(null, { status: 200 })
}
