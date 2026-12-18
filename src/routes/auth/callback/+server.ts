import { redirect, type RequestEvent } from "@sveltejs/kit"
import { eq } from "drizzle-orm"
import { db } from "../../../../db"
import { accounts } from "../../../../db/schema"
import { findAccount, issueAccountSession } from "$lib/server/accounts"
import { exchangeCode, fetchIdentity, type PatreonIdentity } from "$lib/server/patreon"
import { readSessionCookie, setPatreonPendingCookie } from "$lib/server/session"

export const GET = async ({ url, cookies }: RequestEvent) => {
    const code = url.searchParams.get("code")
    const state = url.searchParams.get("state")
    const storedState = cookies.get("oauth_state")

    cookies.delete("oauth_state", { path: "/" })

    if (!code || !state || state !== storedState) {
        redirect(303, "/archive?error=state")
    }

    let accessToken: string
    try {
        accessToken = await exchangeCode(code)
    } catch (e) {
        console.error(e)
        redirect(303, "/archive?error=token")
    }

    let identity: PatreonIdentity
    try {
        identity = await fetchIdentity(accessToken)
    } catch (e) {
        console.error(e)
        redirect(303, "/archive?error=identity")
    }

    const existingSession = readSessionCookie(cookies)

    const [byPatreon] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.patreonUserId, identity.patreonUserId))

    const [byEmail] = identity.email
        ? await db.select().from(accounts).where(eq(accounts.email, identity.email))
        : []

    if (existingSession) {
        if (byPatreon && byPatreon.playerId !== existingSession.playerId) {
            redirect(303, "/account?error=patreon_linked")
        }

        const current = await findAccount(existingSession.playerId)
        const canSetEmail = !current?.email && identity.email && !byEmail

        const [linked] = await db
            .update(accounts)
            .set({
                patreonUserId: identity.patreonUserId,
                tier: identity.tier,
                name: identity.fullName,
                ...(canSetEmail ? { email: identity.email } : {}),
            })
            .where(eq(accounts.playerId, existingSession.playerId))
            .returning()

        if (linked) {
            issueAccountSession(cookies, linked)
            redirect(303, "/account")
        }
    }

    if (!byPatreon) {
        if (byEmail && !byEmail.patreonUserId) {
            const [linked] = await db
                .update(accounts)
                .set({
                    patreonUserId: identity.patreonUserId,
                    tier: identity.tier,
                    name: identity.fullName ?? byEmail.name,
                })
                .where(eq(accounts.playerId, byEmail.playerId))
                .returning()
            issueAccountSession(cookies, linked)
            redirect(303, "/archive")
        }

        setPatreonPendingCookie(cookies, {
            patreonUserId: identity.patreonUserId,
            tier: identity.tier,
            name: identity.fullName,
            email: byEmail ? null : identity.email,
        })
        redirect(303, "/archive")
    }

    const canBackfillEmail = !byPatreon.email && identity.email && !byEmail

    const [account] = await db
        .update(accounts)
        .set({
            tier: identity.tier,
            name: identity.fullName ?? byPatreon.name,
            ...(canBackfillEmail ? { email: identity.email } : {}),
        })
        .where(eq(accounts.playerId, byPatreon.playerId))
        .returning()

    issueAccountSession(cookies, account)
    redirect(303, "/archive")
}
