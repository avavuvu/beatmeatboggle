import { redirect } from "@sveltejs/kit"
import { resolveAccount } from "$lib/server/accounts"
import { readPatreonPending } from "$lib/server/session"
import type { Handle } from "@sveltejs/kit"

const ACCOUNT_ROUTES = ["/archive", "/practice", "/stats/[date]"]

const GATED_ROUTES: Record<string, string> = {
    "/archive/[date]": "/archive?kickback",
    "/practice/play": "/practice?kickback",
    "/stats/[date]": "/stats?kickback",
}

export const handle: Handle = async ({ event, resolve }) => {
    const id = event.route.id ?? ""

    event.locals.account = null
    event.locals.pendingTier = null

    if (ACCOUNT_ROUTES.some((prefix) => id.startsWith(prefix))) {
        event.locals.account = await resolveAccount(event.cookies)
        if (!event.locals.account) {
            event.locals.pendingTier = readPatreonPending(event.cookies)?.tier ?? null
        }
    }

    const tier = event.locals.account?.tier ?? event.locals.pendingTier
    const kickback = GATED_ROUTES[id]

    if (kickback && tier !== "paid") {
        redirect(303, kickback)
    }

    return resolve(event)
}
