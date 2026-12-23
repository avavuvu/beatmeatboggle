import type { RequestEvent } from "@sveltejs/kit"
import {
    accountFromPatreonPending,
    adoptName,
    adoptSettings,
    findAccount,
    issueAccountSession,
    mergeAnonymousPlays,
    summariseAccount,
} from "$lib/server/accounts"
import { clearPatreonPending, clearSessionCookie, readSessionCookie } from "$lib/server/session"

export const POST = async ({ request, cookies }: RequestEvent) => {
    let body: Record<string, unknown> = {}
    try {
        body = await request.json()
    } catch {}

    const session = readSessionCookie(cookies)
    const found = session
        ? await findAccount(session.playerId)
        : await accountFromPatreonPending(cookies, body.playerId)

    if (!found) {
        clearSessionCookie(cookies)
        return new Response("Unauthorized", { status: 401 })
    }

    if (!session) clearPatreonPending(cookies)

    await mergeAnonymousPlays(body.playerId, found.playerId)
    const withSettings = await adoptSettings(found, body.settings)
    const account = await adoptName(withSettings, body.name)
    issueAccountSession(cookies, account)

    return Response.json(summariseAccount(account), {
        headers: { "cache-control": "no-store" },
    })
}
