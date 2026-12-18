import { describe, expect, it } from "vitest"
import { generatePlayerId, isValidPlayerId } from "../playerId"
import {
    hashLoginCode,
    isValidLoginCode,
    normaliseEmail,
    verifyLoginCodeHash,
} from "./loginCode"
import { loginLinkFor } from "./email"
import { parseAccountSettings } from "../accountSettings"
import {
    createSession,
    createUnsubscribeToken,
    isPatron,
    parseSession,
    parseUnsubscribeToken,
    PATREON_PENDING_COOKIE,
    PATRON_COOKIE,
    readSession,
    SESSION_COOKIE,
} from "./session"

const SECRET = "test-session-secret"

describe("session signing", () => {
    it("round-trips signed payloads and rejects tampering", () => {
        const token = createSession({ playerId: "0123456789ab", tier: "paid", checkedAt: 1000 }, SECRET)
        expect(parseSession(token, SECRET)).toEqual({
            playerId: "0123456789ab",
            tier: "paid",
            checkedAt: 1000,
        })
        expect(parseSession(`${token}x`, SECRET)).toBeNull()
        expect(parseSession(token, "wrong-secret")).toBeNull()
    })

    it("reads new session cookies and falls back to legacy patron cookies for isPatron", () => {
        const paid = createSession({ playerId: "0123456789ab", tier: "paid", checkedAt: 10 }, SECRET)
        const free = createSession({ playerId: "abcdef012345", tier: "free", checkedAt: 10 }, SECRET)
        const noPlayerId = createSession({ accountId: 3, tier: "paid", checkedAt: 10 }, SECRET)
        const pendingPaid = createSession(
            { patreonUserId: "9", tier: "paid", name: "Ava", purpose: "patreon" },
            SECRET
        )
        const pendingFree = createSession(
            { patreonUserId: "9", tier: "free", name: "Ava", purpose: "patreon" },
            SECRET
        )
        const legacyPaid = createSession({ patreonUserId: "9", tier: "paid" }, SECRET)

        const reqWith = (cookie: string) =>
            new Request("https://beatmeatboggle.com", { headers: { cookie } })

        expect(readSession(reqWith(`${SESSION_COOKIE}=${paid}`), SECRET)).toEqual({
            playerId: "0123456789ab",
            tier: "paid",
            checkedAt: 10,
        })
        expect(readSession(reqWith(`${SESSION_COOKIE}=${noPlayerId}`), SECRET)).toBeNull()
        expect(isPatron(reqWith(`${SESSION_COOKIE}=${paid}`), SECRET)).toBe(true)
        expect(isPatron(reqWith(`${SESSION_COOKIE}=${free}`), SECRET)).toBe(false)
        expect(isPatron(reqWith(`${PATREON_PENDING_COOKIE}=${pendingPaid}`), SECRET)).toBe(true)
        expect(isPatron(reqWith(`${PATREON_PENDING_COOKIE}=${pendingFree}`), SECRET)).toBe(false)
        expect(isPatron(reqWith(`${PATRON_COOKIE}=${legacyPaid}`), SECRET)).toBe(true)
        expect(isPatron(reqWith(`${SESSION_COOKIE}=${free}; ${PATRON_COOKIE}=${legacyPaid}`), SECRET)).toBe(false)
    })

    it("validates unsubscribe tokens and rejects session tokens used as unsubscribe tokens", () => {
        const token = createUnsubscribeToken("0123456789ab", SECRET)
        const sessionToken = createSession({ playerId: "0123456789ab", tier: "free", checkedAt: 1 }, SECRET)

        expect(parseUnsubscribeToken(token, SECRET)).toBe("0123456789ab")
        expect(parseUnsubscribeToken(sessionToken, SECRET)).toBeNull()
        expect(parseUnsubscribeToken("bad", SECRET)).toBeNull()
    })
})

describe("email and login codes", () => {
    it("normalises emails and validates 6-digit codes", () => {
        expect(normaliseEmail("  Ava@Example.COM ")).toBe("ava@example.com")
        expect(normaliseEmail("not-an-email")).toBeNull()
        expect(normaliseEmail("")).toBeNull()
        expect(isValidLoginCode("042199")).toBe(true)
        expect(isValidLoginCode("12345")).toBe(false)
        expect(isValidLoginCode("abcdef")).toBe(false)
    })

    it("verifies HMAC login codes against the matching email", () => {
        const hash = hashLoginCode("ava@example.com", "042199", SECRET)
        expect(verifyLoginCodeHash("ava@example.com", "042199", hash, SECRET)).toBe(true)
        expect(verifyLoginCodeHash("ava@example.com", "042198", hash, SECRET)).toBe(false)
        expect(verifyLoginCodeHash("other@example.com", "042199", hash, SECRET)).toBe(false)
    })

    it("builds a URL-encoded prefilled login link", () => {
        expect(loginLinkFor("a+b@example.com", "001234")).toBe(
            "https://beatmeatboggle.com/auth/email?email=a%2Bb%40example.com&code=001234"
        )
    })
})

describe("playerId", () => {
    it("generates valid 12-hex player ids", () => {
        const id = generatePlayerId()
        expect(isValidPlayerId(id)).toBe(true)
        expect(isValidPlayerId("not-valid")).toBe(false)
    })
})

describe("account settings", () => {
    it("accepts exactly the synced gameplay settings", () => {
        expect(parseAccountSettings({ hardMode: true, fairFight: false, extraTime: true })).toEqual({
            hardMode: true,
            fairFight: false,
            extraTime: true,
        })
        expect(
            parseAccountSettings({ hardMode: true, fairFight: false, extraTime: true, darkMode: true })
        ).toEqual({ hardMode: true, fairFight: false, extraTime: true })
        expect(parseAccountSettings({ hardMode: true, fairFight: false })).toBeNull()
        expect(parseAccountSettings({ hardMode: "yes", fairFight: false, extraTime: true })).toBeNull()
        expect(parseAccountSettings(null)).toBeNull()
    })
})
