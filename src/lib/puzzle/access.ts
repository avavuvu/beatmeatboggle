import { browser } from "$app/environment"
import { env } from "$env/dynamic/public"

const STORAGE_KEY = "puzzle_beta_access"
const DEFAULT_PASSCODE = "bogglebeta"

const getPasscode = () => (env.PUBLIC_PUZZLE_PASSCODE?.trim() || DEFAULT_PASSCODE).toLowerCase()

export const hasStoredPasscodeAccess = () =>
    browser && localStorage.getItem(STORAGE_KEY) === "1"

export const tryUnlockWithPasscode = (input: string) => {
    if (input.trim().toLowerCase() !== getPasscode()) {
        return false
    }

    if (browser) {
        localStorage.setItem(STORAGE_KEY, "1")
    }
    return true
}
