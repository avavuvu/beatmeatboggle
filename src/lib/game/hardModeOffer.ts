import { browser } from "$app/environment"
import { dateFromKey, HARD_MODE_OFFER, type RecentRecord } from "../constants"
import type { GameSession } from "./gameSession"
import preferences from "../Preferences.svelte"
import { loadGameState } from "../session"

const DISMISSED_KEY = "hardModeOfferDismissed"
const ASK_AGAIN_AFTER_DAYS = 30
const MS_PER_DAY = 24 * 60 * 60 * 1000

const recentlyDismissed = (today: string) => {
    const dismissed = localStorage.getItem(DISMISSED_KEY)
    if (!dismissed) return false

    const days =
        (dateFromKey(today).getTime() - dateFromKey(dismissed).getTime()) /
        MS_PER_DAY
    return days < ASK_AGAIN_AFTER_DAYS
}

const qualifies = ({ wins, attempts }: RecentRecord) =>
    attempts >= HARD_MODE_OFFER.minAttempts &&
    wins / attempts >= HARD_MODE_OFFER.minWinRate

const canOffer = (session: GameSession) =>
    browser &&
    session.playerState === "player" &&
    !session.isArchive &&
    !session.challengedBy &&
    !session.startsInHardMode &&
    session.playerId !== null &&
    !loadGameState(session.saveKey) &&
    !recentlyDismissed(session.dateKey)

export const fetchHardModeOffer = async (
    session: GameSession
): Promise<RecentRecord | null> => {
    if (!canOffer(session)) return null

    try {
        const response = await fetch(
            `/api/recent-record?playerId=${session.playerId}`
        )
        if (!response.ok) return null

        const record: RecentRecord = await response.json()
        return qualifies(record) ? record : null
    } catch {
        return null
    }
}

export const acceptHardModeOffer = () => {
    preferences.settings.hardMode.value = true
}

export const dismissHardModeOffer = (today: string) => {
    localStorage.setItem(DISMISSED_KEY, today)
}
