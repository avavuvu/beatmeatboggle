import type { RecentRecord } from "../constants"
import { scoreOpponent, scorePlayer } from "../game/scoring"
import { dayNumber } from "../wrapped/days"

export type RecordGame = {
    dateKey: string
    words: string[]
    fairFight: boolean
    avasWords: string[]
    seedWord: string | null
}

export type GameOutcome = "won" | "played"

export type HistoryGame = RecordGame & {
    mode: "daily" | "archive"
}

export type HistorySummary = {
    outcomes: Record<string, GameOutcome>
    games: number
    wins: number
    averageScore: number | null
    bestScore: number | null
    currentStreak: number
    longestStreak: number
}

const scoreGame = (game: RecordGame) => {
    const match = {
        opponentWords: game.avasWords,
        fairFight: game.fairFight,
        seedWord: game.seedWord,
        boardDate: game.dateKey,
    }
    const score = scorePlayer({ words: game.words, match })
    const avaScore = scoreOpponent({ playerWords: game.words, match })
    return { score, won: score > avaScore }
}

export const tallyRecord = (games: RecordGame[]): RecentRecord => ({
    attempts: games.length,
    wins: games.filter((game) => scoreGame(game).won).length,
})

export const summariseHistory = (
    games: HistoryGame[],
    today: string
): HistorySummary => {
    const outcomes: Record<string, GameOutcome> = {}
    let wins = 0
    let totalScore = 0
    let bestScore: number | null = null

    for (const game of games) {
        const { score, won } = scoreGame(game)
        outcomes[game.dateKey] = won ? "won" : "played"
        if (won) wins++
        totalScore += score
        if (bestScore === null || score > bestScore) bestScore = score
    }

    const dailyDays = [
        ...new Set(
            games
                .filter((g) => g.mode === "daily" && g.dateKey <= today)
                .map((g) => dayNumber(g.dateKey))
        ),
    ].sort((a, b) => a - b)

    let longestStreak = 0
    let run = 0
    for (let i = 0; i < dailyDays.length; i++) {
        if (i > 0 && dailyDays[i] === dailyDays[i - 1] + 1) run++
        else run = 1
        if (run > longestStreak) longestStreak = run
    }

    const todayDay = dayNumber(today)
    const lastDay = dailyDays.at(-1)
    const currentStreak =
        lastDay !== undefined && todayDay - lastDay <= 1 ? run : 0

    return {
        outcomes,
        games: games.length,
        wins,
        averageScore:
            games.length > 0 ? Math.round(totalScore / games.length) : null,
        bestScore,
        currentStreak,
        longestStreak,
    }
}
