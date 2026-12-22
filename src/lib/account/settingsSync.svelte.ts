import { SYNCED_SETTINGS, type AccountSettings } from "$lib/account/settings"
import { currentSettings, getStoredAccount, saveAccountSettings } from "$lib/account"

const SAVE_DELAY_MS = 250

const sameSettings = (a: AccountSettings, b: AccountSettings) =>
    SYNCED_SETTINGS.every((key) => a[key] === b[key])

export const startSettingsSync = () =>
    $effect.root(() => {
        let timer: ReturnType<typeof setTimeout> | undefined
        let pending: AccountSettings | null = null

        const flush = () => {
            if (!pending) return
            const toSave = pending
            pending = null
            clearTimeout(timer)
            timer = undefined
            saveAccountSettings(toSave)
        }

        $effect(() => {
            const settings = currentSettings()
            clearTimeout(timer)
            pending = null
            const stored = getStoredAccount()
            if (!stored?.settings || sameSettings(settings, stored.settings)) return
            pending = settings
            timer = setTimeout(flush, SAVE_DELAY_MS)
        })

        addEventListener("pagehide", flush)

        return () => {
            removeEventListener("pagehide", flush)
            flush()
        }
    })
