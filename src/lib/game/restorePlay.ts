import { browser } from "$app/environment"
import { getStoredAccount, hasSignedInCookie } from "$lib/account"
import { loadGameState, saveGameState, type SavedGameState } from "$lib/session"

const TIMEOUT_MS = 5000

type MyPlayResponse = {
    play: { words: string[]; hardMode: boolean } | null
    average?: number
    hardModeAverage?: boolean
}

export const restoreSavedPlay = async (dateKey: string): Promise<SavedGameState | null> => {
    if (!browser) return null
    if (loadGameState(dateKey)) return null
    if (!getStoredAccount() && !hasSignedInCookie()) return null

    try {
        const response = await fetch(`/api/my-play?dateKey=${dateKey}`, {
            signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        if (!response.ok) return null

        const { play, average, hardModeAverage }: MyPlayResponse =
            await response.json()
        if (!play || loadGameState(dateKey)) return null

        const state: SavedGameState = {
            foundWords: play.words,
            secondsLeft: 0,
            gameOver: true,
            hardMode: play.hardMode,
            ...(hardModeAverage ? { hardModeAverage: true } : {}),
            average,
            cached: true,
        }
        saveGameState(dateKey, state)
        return state
    } catch {
        return null
    }
}
