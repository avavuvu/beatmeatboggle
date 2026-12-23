import { and, eq, isNull } from "drizzle-orm"
import type { Cookies } from "@sveltejs/kit"
import { db, sql as neonSql } from "../../../db"
import { accounts } from "../../../db/schema"
import { generatePlayerId, isValidPlayerId } from "../session/playerId"
import { parseAccountSettings, type AccountSettings } from "../account/settings"
import { refreshWrappedAfterMerge } from "./wrapped/cache"
import {
    clearSessionCookie,
    readPatreonPending,
    readSessionCookie,
    setSessionCookie,
    type AccountTier,
    type SessionPayload,
} from "./session"

export {
    hashLoginCode,
    isValidLoginCode,
    normaliseEmail,
    verifyLoginCodeHash,
} from "./loginCode"

export type Account = typeof accounts.$inferSelect

export type ResolvedAccount = {
    playerId: string
    tier: AccountTier
    name: string | null
}

export type AccountSummary = {
    playerId: string
    tier: AccountTier
    name: string | null
    email: string | null
    patreonLinked: boolean
    marketingOptIn: boolean
    settings: AccountSettings | null
}

const SESSION_RECHECK_MS = 60 * 60 * 1000
const UNIQUE_VIOLATION = "23505"
const MAX_NAME_LENGTH = 40

export const parseAccountName = (value: unknown): string | null | undefined => {
    if (value === null) return null
    if (typeof value !== "string") return undefined
    const trimmed = value.trim().replace(/\s+/g, " ")
    if (trimmed.length === 0) return null
    if (trimmed.length > MAX_NAME_LENGTH) return undefined
    return trimmed
}

const isUniqueViolation = (error: unknown): boolean => {
    if (typeof error !== "object" || error === null) return false
    const { code, cause } = error as { code?: unknown; cause?: unknown }
    return code === UNIQUE_VIOLATION || isUniqueViolation(cause)
}

export const findAccount = async (playerId: string): Promise<Account | null> => {
    const [account] = await db.select().from(accounts).where(eq(accounts.playerId, playerId))
    return account ?? null
}

export const createAccount = async ({
    browserPlayerId,
    email = null,
    patreonUserId = null,
    name = null,
    tier = "free",
}: {
    browserPlayerId: unknown
    email?: string | null
    patreonUserId?: string | null
    name?: string | null
    tier?: AccountTier
}): Promise<Account> => {
    let playerId =
        isValidPlayerId(browserPlayerId) && !(await findAccount(browserPlayerId))
            ? browserPlayerId
            : generatePlayerId()

    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const [account] = await db
                .insert(accounts)
                .values({ playerId, email, patreonUserId, name, tier })
                .returning()
            return account
        } catch (error) {
            if (!isUniqueViolation(error)) throw error
            if (email) {
                const [byEmail] = await db.select().from(accounts).where(eq(accounts.email, email))
                if (byEmail) return byEmail
            }
            if (patreonUserId) {
                const [byPatreon] = await db
                    .select()
                    .from(accounts)
                    .where(eq(accounts.patreonUserId, patreonUserId))
                if (byPatreon) return byPatreon
            }
            playerId = generatePlayerId()
        }
    }

    throw new Error("could not create account")
}

export const accountFromPatreonPending = async (
    cookies: Cookies,
    browserPlayerId: unknown
): Promise<Account | null> => {
    const pending = readPatreonPending(cookies)
    if (!pending) return null

    const [existing] = await db
        .select()
        .from(accounts)
        .where(eq(accounts.patreonUserId, pending.patreonUserId))

    if (!existing) {
        if (pending.email) {
            const [byEmail] = await db
                .select()
                .from(accounts)
                .where(eq(accounts.email, pending.email))
            if (byEmail && !byEmail.patreonUserId) {
                const [linked] = await db
                    .update(accounts)
                    .set({
                        patreonUserId: pending.patreonUserId,
                        tier: pending.tier,
                        name: byEmail.name ?? pending.name,
                    })
                    .where(eq(accounts.playerId, byEmail.playerId))
                    .returning()
                return linked
            }
            if (byEmail) {
                return createAccount({
                    browserPlayerId,
                    patreonUserId: pending.patreonUserId,
                    name: pending.name,
                    tier: pending.tier,
                })
            }
        }
        return createAccount({
            browserPlayerId,
            email: pending.email,
            patreonUserId: pending.patreonUserId,
            name: pending.name,
            tier: pending.tier,
        })
    }

    let emailToSet: string | undefined
    if (!existing.email && pending.email) {
        const [owner] = await db
            .select({ playerId: accounts.playerId })
            .from(accounts)
            .where(eq(accounts.email, pending.email))
        if (!owner) emailToSet = pending.email
    }

    const [updated] = await db
        .update(accounts)
        .set({
            tier: pending.tier,
            name: existing.name ?? pending.name,
            ...(emailToSet ? { email: emailToSet } : {}),
        })
        .where(eq(accounts.playerId, existing.playerId))
        .returning()
    return updated
}

export const mergeAnonymousPlays = async (
    browserPlayerId: unknown,
    accountPlayerId: string
): Promise<void> => {
    if (!isValidPlayerId(browserPlayerId) || browserPlayerId === accountPlayerId) return
    if (await findAccount(browserPlayerId)) return

    const [{ moved }] = await neonSql`
        with moved_rows as (
            update player_words
            set player_id = ${accountPlayerId}
            where player_id = ${browserPlayerId}
                and (
                    mode = 'challenge'
                    or date_key not in (
                        select date_key from player_words
                        where player_id = ${accountPlayerId} and mode in ('daily', 'archive')
                    )
                )
            returning 1
        )
        select count(*)::int as moved from moved_rows
    `
    if (moved === 0) return

    try {
        await refreshWrappedAfterMerge(accountPlayerId, browserPlayerId)
    } catch (error) {
        console.error("wrapped refresh after merge failed", error)
    }
}

export const adoptSettings = async (account: Account, browserSettings: unknown): Promise<Account> => {
    if (account.settings) return account
    const settings = parseAccountSettings(browserSettings)
    if (!settings) return account

    const [updated] = await db
        .update(accounts)
        .set({ settings })
        .where(and(eq(accounts.playerId, account.playerId), isNull(accounts.settings)))
        .returning()
    return updated ?? (await findAccount(account.playerId)) ?? account
}

export const adoptName = async (account: Account, browserName: unknown): Promise<Account> => {
    if (account.name) return account
    const name = parseAccountName(browserName)
    if (!name) return account

    const [updated] = await db
        .update(accounts)
        .set({ name })
        .where(and(eq(accounts.playerId, account.playerId), isNull(accounts.name)))
        .returning()
    return updated ?? (await findAccount(account.playerId)) ?? account
}

export const summariseAccount = (account: Account): AccountSummary => ({
    playerId: account.playerId,
    tier: account.tier,
    name: account.name,
    email: account.email,
    patreonLinked: account.patreonUserId !== null,
    marketingOptIn: account.marketingOptIn,
    settings: parseAccountSettings(account.settings),
})

export const issueAccountSession = (
    cookies: Cookies,
    account: { playerId: string; tier: AccountTier }
) => {
    setSessionCookie(cookies, {
        playerId: account.playerId,
        tier: account.tier,
        checkedAt: Date.now(),
    })
}

const sessionIsCurrent = (session: SessionPayload, account: Account) =>
    Date.now() - session.checkedAt < SESSION_RECHECK_MS && session.tier === account.tier

export const resolveAccount = async (cookies: Cookies): Promise<ResolvedAccount | null> => {
    const session = readSessionCookie(cookies)
    if (!session) return null

    const account = await findAccount(session.playerId)
    if (!account) {
        clearSessionCookie(cookies)
        return null
    }

    if (!sessionIsCurrent(session, account)) issueAccountSession(cookies, account)
    return { playerId: account.playerId, tier: account.tier, name: account.name }
}
