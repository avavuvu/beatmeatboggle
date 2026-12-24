import { browser } from "$app/environment"
import { GAME_KEY_PREFIX } from "$lib/constants"

const GAME_DATE_KEY = new RegExp(`^${GAME_KEY_PREFIX}\\d{4}-\\d{2}-\\d{2}`)

export type SavedGameState = {
    foundWords: string[]
    secondsLeft: number
    gameOver: boolean
    average?: number
    hardMode?: boolean
    hardModeAverage?: boolean
    cached?: boolean
}

export const saveGameState = (dateKey: string, state: SavedGameState): void => {
    if (!browser) return

    localStorage.setItem(`${GAME_KEY_PREFIX}${dateKey}`, JSON.stringify(state))
}

export const parseSavedGame = (saved: string | null): SavedGameState | null => {
    if (!saved) {
        return null
    }

    try {
        const state = JSON.parse(saved)
        if (!Array.isArray(state?.foundWords) || typeof state.secondsLeft !== "number") {
            return null
        }
        return state
    } catch {
        return null
    }
}

export const loadGameState = (dateKey: string): SavedGameState | null => {
    if (!browser) {
        return null
    }

    return parseSavedGame(localStorage.getItem(`${GAME_KEY_PREFIX}${dateKey}`))
}

export const clearLocalGames = (onlyCached = false): void => {
    if (!browser) return

    const toRemove: string[] = []
    for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)
        if (!key || !GAME_DATE_KEY.test(key)) continue
        if (!onlyCached) {
            toRemove.push(key)
            continue
        }
        try {
            const parsed = JSON.parse(localStorage.getItem(key) ?? "")
            if (parsed?.cached === true) toRemove.push(key)
        } catch {}
    }

    for (const key of toRemove) localStorage.removeItem(key)
}

export const markLocalGamesCached = (): void => {
    if (!browser) return

    for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)
        if (!key || !GAME_DATE_KEY.test(key)) continue
        try {
            const parsed = JSON.parse(localStorage.getItem(key) ?? "")
            if (parsed && !parsed.cached) {
                localStorage.setItem(key, JSON.stringify({ ...parsed, cached: true }))
            }
        } catch {}
    }
}
