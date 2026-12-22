import { createHmac, timingSafeEqual } from "node:crypto"
import type { Cookies } from "@sveltejs/kit"
import { isValidPlayerId } from "../session/playerId"

export type AccountTier = "free" | "paid"
export type PatronTier = AccountTier

export type SessionPayload = {
    playerId: string
    tier: AccountTier
    checkedAt: number
}

export type LegacyPatronSession = {
    patreonUserId: string
    tier: AccountTier
    fullName: string | null
    thumbUrl: string | null
    accessToken: string
    refreshToken: string
    checkedAt: number
}

type UnsubscribePayload = {
    playerId: string
    purpose: "unsubscribe"
}

export type PatreonPending = {
    patreonUserId: string
    tier: AccountTier
    name: string | null
    email?: string | null
    purpose: "patreon"
}

export const SESSION_COOKIE = "session"
export const SIGNED_IN_COOKIE = "signed_in"
export const PATREON_PENDING_COOKIE = "patreon_pending"
export const PATRON_COOKIE = "patron_session"

const SESSION_MAX_AGE = 60 * 60 * 24 * 365

const getSecret = (secret?: string) => {
    const value = secret ?? process.env.SESSION_SECRET
    if (!value) throw new Error("SESSION_SECRET is not set")
    return value
}

const sign = (payload: string, secret: string) =>
    createHmac("sha256", secret).update(payload).digest("hex")

export const createSession = <T extends Record<string, unknown>>(
    data: T,
    secret?: string
): string => {
    const payload = Buffer.from(JSON.stringify(data)).toString("base64url")
    return `${payload}.${sign(payload, getSecret(secret))}`
}

export const parseSession = <T extends Record<string, unknown>>(
    cookie: string | undefined,
    secret?: string
): T | null => {
    const resolved = secret ?? process.env.SESSION_SECRET
    if (!cookie || !resolved) return null
    const dot = cookie.lastIndexOf(".")
    if (dot === -1) return null
    const payload = cookie.slice(0, dot)
    const sig = cookie.slice(dot + 1)
    const expected = sign(payload, resolved)
    if (sig.length !== expected.length) return null
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
    try {
        return JSON.parse(Buffer.from(payload, "base64url").toString()) as T
    } catch {
        return null
    }
}

export const cookieValue = (req: Request, name: string): string | undefined => {
    const header = req.headers.get("cookie") ?? ""
    for (const part of header.split(";")) {
        const [key, ...rest] = part.trim().split("=")
        if (key === name) return decodeURIComponent(rest.join("="))
    }
    return undefined
}

const isValidSessionPayload = (value: unknown): value is SessionPayload =>
    typeof value === "object" &&
    value !== null &&
    typeof (value as SessionPayload).playerId === "string" &&
    isValidPlayerId((value as SessionPayload).playerId) &&
    ((value as SessionPayload).tier === "free" ||
        (value as SessionPayload).tier === "paid") &&
    typeof (value as SessionPayload).checkedAt === "number"

export const setSessionCookie = (cookies: Cookies, session: SessionPayload) => {
    const options = {
        path: "/",
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: SESSION_MAX_AGE,
    } as const
    cookies.set(SESSION_COOKIE, createSession(session), { ...options, httpOnly: true })
    cookies.set(SIGNED_IN_COOKIE, "1", { ...options, httpOnly: false })
}

export const clearSessionCookie = (cookies: Cookies) => {
    cookies.delete(SESSION_COOKIE, { path: "/" })
    cookies.delete(SIGNED_IN_COOKIE, { path: "/" })
}

export const readSessionCookie = (cookies: Cookies): SessionPayload | null => {
    const session = parseSession<SessionPayload>(cookies.get(SESSION_COOKIE))
    return isValidSessionPayload(session) ? session : null
}

export const readLegacyPatronCookie = (cookies: Cookies): LegacyPatronSession | null => {
    const session = parseSession<LegacyPatronSession>(cookies.get(PATRON_COOKIE))
    return session?.patreonUserId ? session : null
}

export const clearLegacyPatronCookie = (cookies: Cookies) => {
    cookies.delete(PATRON_COOKIE, { path: "/" })
}

export const readSession = (req: Request, secret?: string): SessionPayload | null => {
    const session = parseSession<SessionPayload>(cookieValue(req, SESSION_COOKIE), secret)
    return isValidSessionPayload(session) ? session : null
}

export const isPatron = (req: Request, secret?: string): boolean => {
    const session = readSession(req, secret)
    if (session) return session.tier === "paid"
    const pending = parseSession<PatreonPending>(
        cookieValue(req, PATREON_PENDING_COOKIE),
        secret
    )
    if (pending?.purpose === "patreon") return pending.tier === "paid"
    const legacy = parseSession<LegacyPatronSession>(cookieValue(req, PATRON_COOKIE), secret)
    return legacy?.tier === "paid"
}

export const isAdmin = (req: Request): boolean => {
    const token = process.env.ADMIN_TOKEN
    return !!token && req.headers.get("authorization") === token
}

export const createUnsubscribeToken = (playerId: string, secret?: string): string =>
    createSession<UnsubscribePayload>({ playerId, purpose: "unsubscribe" }, secret)

export const parseUnsubscribeToken = (
    token: string | null | undefined,
    secret?: string
): string | null => {
    const payload = parseSession<UnsubscribePayload>(token ?? undefined, secret)
    if (payload?.purpose !== "unsubscribe" || !isValidPlayerId(payload.playerId)) {
        return null
    }
    return payload.playerId
}

export const setPatreonPendingCookie = (
    cookies: Cookies,
    identity: Omit<PatreonPending, "purpose">
) => {
    cookies.set(PATREON_PENDING_COOKIE, createSession<PatreonPending>({ ...identity, purpose: "patreon" }), {
        path: "/",
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60,
    })
    cookies.set(SIGNED_IN_COOKIE, "1", {
        path: "/",
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 60,
    })
}

export const readPatreonPending = (
    cookies: Cookies
): { patreonUserId: string; tier: AccountTier; name: string | null; email: string | null } | null => {
    const pending = parseSession<PatreonPending>(cookies.get(PATREON_PENDING_COOKIE))
    if (pending?.purpose === "patreon" && typeof pending.patreonUserId === "string") {
        return {
            patreonUserId: pending.patreonUserId,
            tier: pending.tier,
            name: pending.name ?? null,
            email: typeof pending.email === "string" ? pending.email : null,
        }
    }
    const legacy = readLegacyPatronCookie(cookies)
    if (legacy) {
        return {
            patreonUserId: legacy.patreonUserId,
            tier: legacy.tier,
            name: legacy.fullName,
            email: null,
        }
    }
    return null
}

export const clearPatreonPending = (cookies: Cookies) => {
    cookies.delete(PATREON_PENDING_COOKIE, { path: "/" })
    clearLegacyPatronCookie(cookies)
}
