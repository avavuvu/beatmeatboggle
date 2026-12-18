import { browser } from "$app/environment"
import { dateFromKey } from "./constants"
import type { GameSession } from "./gameSession"
import { loadGameState } from "./session"
import { wrappedVisible } from "./wrappedRelease"

const DISMISSED_KEY = "wrappedOfferDismissed"
const ASK_AGAIN_AFTER_DAYS = 7
const OFFER_UNTIL = "2027-01-31"
const MS_PER_DAY = 24 * 60 * 60 * 1000

export type WrappedOfferData = { games: number }

const recentlyDismissed = (today: string) => {
    const dismissed = localStorage.getItem(DISMISSED_KEY)
    if (!dismissed) return false

    const days =
        (dateFromKey(today).getTime() - dateFromKey(dismissed).getTime()) /
        MS_PER_DAY
    return days < ASK_AGAIN_AFTER_DAYS
}

const canOffer = (session: GameSession) =>
    browser &&
    wrappedVisible() &&
    session.playerState === "player" &&
    !session.isArchive &&
    !session.challengedBy &&
    session.playerId !== null &&
    session.dateKey <= OFFER_UNTIL &&
    !loadGameState(session.saveKey) &&
    !recentlyDismissed(session.dateKey)

export const fetchWrappedOffer = async (
    session: GameSession
): Promise<WrappedOfferData | null> => {
    if (!canOffer(session)) return null

    try {
        const response = await fetch(
            `/api/wrapped-viewed?playerId=${session.playerId}`
        )
        if (!response.ok) return null

        const { viewed, games }: { viewed: boolean; games: number } =
            await response.json()
        return viewed ? null : { games }
    } catch {
        return null
    }
}

export const dismissWrappedOffer = (today: string) => {
    localStorage.setItem(DISMISSED_KEY, today)
}

export const markWrappedViewed = (playerId: string) =>
    fetch("/api/wrapped-viewed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId }),
    }).catch(() => undefined)
