import { and, eq, gt, lt, sql } from "drizzle-orm"
import type { RequestEvent } from "@sveltejs/kit"
import { db } from "../../../../db"
import { accounts, loginCodes } from "../../../../db/schema"
import {
    createAccount,
    issueAccountSession,
    isValidLoginCode,
    mergeAnonymousPlays,
    normaliseEmail,
    verifyLoginCodeHash,
} from "$lib/server/accounts"

const MAX_ATTEMPTS = 5

export const POST = async ({ request, cookies }: RequestEvent) => {
    let body: Record<string, unknown>
    try {
        body = await request.json()
    } catch {
        return new Response("Bad Request", { status: 400 })
    }

    const email = normaliseEmail(body.email)
    const code = typeof body.code === "string" ? body.code.trim() : ""

    if (!email || !isValidLoginCode(code)) {
        return new Response("Invalid email or code", { status: 400 })
    }

    const [row] = await db
        .update(loginCodes)
        .set({ attempts: sql`${loginCodes.attempts} + 1` })
        .where(
            and(
                eq(loginCodes.email, email),
                lt(loginCodes.attempts, MAX_ATTEMPTS),
                gt(loginCodes.expiresAt, new Date())
            )
        )
        .returning({ codeHash: loginCodes.codeHash })

    if (!row || !verifyLoginCodeHash(email, code, row.codeHash)) {
        return new Response("Invalid or expired code", { status: 400 })
    }

    await db.delete(loginCodes).where(eq(loginCodes.email, email))

    const [existing] = await db.select().from(accounts).where(eq(accounts.email, email))
    const account = existing ?? (await createAccount({ email, browserPlayerId: body.playerId }))

    await mergeAnonymousPlays(body.playerId, account.playerId)
    issueAccountSession(cookies, account)

    return new Response(null, { status: 204 })
}
