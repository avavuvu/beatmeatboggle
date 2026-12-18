import { eq } from "drizzle-orm"
import type { Actions, PageServerLoad } from "./$types"
import { db } from "../../../../db"
import { accounts } from "../../../../db/schema"
import { parseUnsubscribeToken } from "$lib/server/session"

export const load: PageServerLoad = ({ url }) => ({
    valid: parseUnsubscribeToken(url.searchParams.get("token")) !== null,
    unsubscribed: false,
})

export const actions: Actions = {
    default: async ({ url }) => {
        const playerId = parseUnsubscribeToken(url.searchParams.get("token"))
        if (playerId === null) return { unsubscribed: false }

        await db
            .update(accounts)
            .set({ marketingOptIn: false })
            .where(eq(accounts.playerId, playerId))

        return { unsubscribed: true }
    },
}
