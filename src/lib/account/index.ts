import { browser } from "$app/environment"
import {
    clearLocalGames,
    getPlayerId,
    markLocalGamesCached,
    resetPlayerId,
    setPlayerId,
} from "$lib/session"
import type { AccountTier } from "$lib/server/session"
import { isValidPlayerId } from "$lib/session/playerId"
import { parseAccountSettings, SYNCED_SETTINGS, type AccountSettings } from "$lib/account/settings"
import preferences from "$lib/Preferences.svelte"

export const ACCOUNT_KEY = "account"
const PLAYER_NAME_KEY = "playerName"
const SIGNED_IN_COOKIE = "signed_in"
const SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000
const CHECKED_KEY = "accountChecked"

export type StoredAccount = {
    tier: AccountTier
    name: string | null
    email: string | null
    patreonLinked: boolean
    marketingOptIn: boolean
    settings: AccountSettings | null
    syncedAt: number
}

type AccountResponse = Omit<StoredAccount, "syncedAt"> & { playerId: string | null }

export const getStoredAccount = (): StoredAccount | null => {
    if (!browser) return null
    const raw = localStorage.getItem(ACCOUNT_KEY)
    if (!raw) return null
    try {
        const parsed = JSON.parse(raw) as Partial<StoredAccount>
        if (
            (parsed.tier !== "free" && parsed.tier !== "paid") ||
            typeof parsed.syncedAt !== "number"
        ) {
            return null
        }
        return {
            tier: parsed.tier,
            name: parsed.name ?? null,
            email: parsed.email ?? null,
            patreonLinked: Boolean(parsed.patreonLinked),
            marketingOptIn: Boolean(parsed.marketingOptIn),
            settings: parseAccountSettings(parsed.settings),
            syncedAt: parsed.syncedAt,
        }
    } catch {
        return null
    }
}

const writeStoredAccount = (account: StoredAccount) => {
    if (!browser) return
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
}

export const hasSignedInCookie = () =>
    browser && document.cookie.split("; ").some((part) => part.startsWith(`${SIGNED_IN_COOKIE}=`))

export const currentSettings = (): AccountSettings => {
    const settings = {} as AccountSettings
    for (const key of SYNCED_SETTINGS) settings[key] = preferences.settings[key].value
    return settings
}

const applySettings = (settings: AccountSettings) => {
    for (const key of SYNCED_SETTINGS) preferences.settings[key].value = settings[key]
}

export const saveAccountSettings = async (settings: AccountSettings): Promise<boolean> => {
    const response = await fetch("/auth/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
        keepalive: true,
    })
    if (!response.ok) return false
    const stored = getStoredAccount()
    if (stored) writeStoredAccount({ ...stored, settings })
    return true
}

let inFlight: Promise<StoredAccount | null> | null = null

export const syncAccount = (): Promise<StoredAccount | null> => {
    if (!browser) return Promise.resolve(null)
    inFlight ??= requestAccount().finally(() => {
        inFlight = null
    })
    return inFlight
}

const requestAccount = async (): Promise<StoredAccount | null> => {
    const previousPlayerId = getPlayerId()
    const response = await fetch("/auth/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            playerId: previousPlayerId,
            settings: currentSettings(),
            name: localStorage.getItem(PLAYER_NAME_KEY),
        }),
    })

    if (response.status === 401) {
        localStorage.removeItem(ACCOUNT_KEY)
        return null
    }

    if (!response.ok) return getStoredAccount()

    const { playerId, ...account } = (await response.json()) as AccountResponse
    if (isValidPlayerId(playerId)) {
        if (previousPlayerId && playerId !== previousPlayerId) {
            clearLocalGames(false)
        } else {
            markLocalGamesCached()
        }
        setPlayerId(playerId)
    }

    const settings = parseAccountSettings(account.settings)
    if (settings) applySettings(settings)

    const stored: StoredAccount = { ...account, settings, syncedAt: Date.now() }
    writeStoredAccount(stored)
    if (account.name) localStorage.setItem(PLAYER_NAME_KEY, account.name)
    return stored
}

export const hydrateAccount = async (serverHasAccount = false): Promise<StoredAccount | null> => {
    if (!browser) return null
    const stored = getStoredAccount()
    if (!stored) {
        const firstCheck = localStorage.getItem(CHECKED_KEY) === null
        if (!serverHasAccount && !hasSignedInCookie() && !firstCheck) return null
        try {
            const account = await syncAccount()
            localStorage.setItem(CHECKED_KEY, "1")
            return account
        } catch {
            return null
        }
    }
    if (!stored.settings || Date.now() - stored.syncedAt > SYNC_INTERVAL_MS) {
        return syncAccount()
    }
    return stored
}

export const saveAccountName = async (name: string | null): Promise<string | null | undefined> => {
    const response = await fetch("/auth/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
    })
    if (!response.ok) return undefined
    const body = (await response.json()) as { name: string | null }
    const stored = getStoredAccount()
    if (stored) writeStoredAccount({ ...stored, name: body.name })
    if (body.name) localStorage.setItem(PLAYER_NAME_KEY, body.name)
    else localStorage.removeItem(PLAYER_NAME_KEY)
    return body.name
}

export const setMarketingOptIn = async (marketingOptIn: boolean): Promise<boolean> => {
    const response = await fetch("/auth/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketingOptIn }),
    })
    if (!response.ok) return false
    const stored = getStoredAccount()
    if (stored) writeStoredAccount({ ...stored, marketingOptIn })
    return true
}

const forgetAccount = () => {
    if (!browser) return
    localStorage.removeItem(ACCOUNT_KEY)
    clearLocalGames(true)
    resetPlayerId()
}

export const logoutAccount = async (): Promise<void> => {
    await fetch("/auth/logout", { method: "POST" })
    forgetAccount()
}

export const deleteAccount = async (): Promise<boolean> => {
    const response = await fetch("/auth/account", { method: "DELETE" })
    if (!response.ok) return false
    forgetAccount()
    return true
}
