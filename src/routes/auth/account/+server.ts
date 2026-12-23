import { eq } from "drizzle-orm"
import type { RequestEvent } from "@sveltejs/kit"
import { db } from "../../../../db"
import { accounts } from "../../../../db/schema"
import {
    clearLegacyPatronCookie,
    clearSessionCookie,
    readSessionCookie,
} from "$lib/server/session"
import { parseAccountSettings } from "$lib/account/settings"
import { parseAccountName } from "$lib/server/accounts"

export const PATCH = async ({ request, cookies }: RequestEvent) => {
    const session = readSessionCookie(cookies)
    if (!session) {
        return new Response("Unauthorized", { status: 401 })
    }

    let body: Record<string, unknown>
    try {
        body = await request.json()
    } catch {
        return new Response("Bad Request", { status: 400 })
    }

    const changes: Partial<typeof accounts.$inferInsert> = {}

    if (typeof body.marketingOptIn === "boolean") {
        changes.marketingOptIn = body.marketingOptIn
        if (body.marketingOptIn) changes.marketingOptInAt = new Date()
    } else if (body.marketingOptIn !== undefined) {
        return new Response("Bad Request", { status: 400 })
    }

    if (body.settings !== undefined) {
        const settings = parseAccountSettings(body.settings)
        if (!settings) return new Response("Bad Request", { status: 400 })
        changes.settings = settings
    }

    if (body.name !== undefined) {
        const name = parseAccountName(body.name)
        if (name === undefined) return new Response("Bad Request", { status: 400 })
        changes.name = name
    }

    if (Object.keys(changes).length === 0) {
        return new Response("Bad Request", { status: 400 })
    }

    const [updated] = await db
        .update(accounts)
        .set(changes)
        .where(eq(accounts.playerId, session.playerId))
        .returning({
            name: accounts.name,
            marketingOptIn: accounts.marketingOptIn,
            settings: accounts.settings,
        })

    if (!updated) {
        clearSessionCookie(cookies)
        return new Response("Unauthorized", { status: 401 })
    }

    return Response.json(updated)
}

export const DELETE = async ({ cookies }: RequestEvent) => {
    const session = readSessionCookie(cookies)
    if (!session) {
        return new Response("Unauthorized", { status: 401 })
    }

    await db.delete(accounts).where(eq(accounts.playerId, session.playerId))
    clearSessionCookie(cookies)
    clearLegacyPatronCookie(cookies)

    return new Response(null, { status: 204 })
}
