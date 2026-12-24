import type { PlayerState } from "../constants"
import type { ResolvedBoard } from "../board/settings"
import type { Grid } from "../board/grid"
import type { Match } from "./scoring"
import { isValidDateKey } from "../dates"
import { getPlayerId, loadGameState } from "$lib/session"
import preferences from "../Preferences.svelte"

export type GameSession = {
    board: Grid & { time: number }
    seedWord: string | null
    dateKey: string
    saveKey: string
    playerState: PlayerState
    startsInHardMode: boolean
    totalPossibleWords: string[]
    playerId: string | null
    challengedBy: string | null
    isArchive: boolean
    opponentName: string
    match: Match
}

export const loadSavedPlay = (
    session: Pick<GameSession, "saveKey" | "dateKey" | "challengedBy">,
    load = loadGameState
) => {
    const saved = load(session.saveKey)
    if (saved) return saved
    if (session.challengedBy) {
        const daily = load(session.dateKey)
        if (daily?.gameOver) return daily
    }
    return null
}

export const createGameSession = ({
    dateKey,
    playerState,
    board: { size, letters, time, totalWords, seedWord = null },
    opponentWords,
    opponentName,
    challengedBy,
    isArchive = false,
}: {
    dateKey: string
    playerState: PlayerState
    board: ResolvedBoard
    opponentWords: string[] | null
    opponentName: string
    challengedBy: string | null
    isArchive?: boolean
}): GameSession => {
    const extraTime = preferences.settings.extraTime.value ? 2 * 60 : 0
    const saveKey = challengedBy
        ? `${dateKey}_challenge_${challengedBy}`
        : dateKey

    const saved =
        playerState === "ava"
            ? null
            : loadSavedPlay({ saveKey, dateKey, challengedBy })
    const startsInHardMode =
        playerState !== "ava" &&
        (saved ? saved.hardMode === true : preferences.settings.hardMode.value)

    return {
        board: { size, letters, time: time + extraTime },
        seedWord,
        dateKey,
        saveKey,
        playerState,
        startsInHardMode,
        totalPossibleWords: totalWords,
        playerId: getPlayerId(),
        challengedBy,
        isArchive,
        opponentName,
        match: {
            opponentWords,
            seedWord,
            boardDate: isValidDateKey(dateKey) ? dateKey : null,
            fairFight:
                challengedBy !== null ||
                startsInHardMode ||
                preferences.settings.fairFight.value,
        },
    }
}
