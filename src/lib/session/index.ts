import { browser } from "$app/environment"
import { PLAYER_ID_KEY } from "$lib/constants"
import { generatePlayerId } from "$lib/session/playerId"

export * from "./gameState"
export { generatePlayerId }

export const getPlayerId = (): string | null => {
    if (!browser) return null

    const id = localStorage.getItem(PLAYER_ID_KEY)

    if (id) {
        return id
    }

    const newId = generatePlayerId()
    localStorage.setItem(PLAYER_ID_KEY, newId)

    return newId
}

export const setPlayerId = (id: string): void => {
    if (!browser) return
    localStorage.setItem(PLAYER_ID_KEY, id)
}

export const resetPlayerId = (): string => {
    const newId = generatePlayerId()
    if (browser) localStorage.setItem(PLAYER_ID_KEY, newId)
    return newId
}
