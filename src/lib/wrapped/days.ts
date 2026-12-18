import { findPath, wordToTiles } from "../boardPath"
import { scoreOpponent, scorePlayer, scoreSolo } from "../scoring"
import type { BoardWord, WrappedBoard, WrappedDay, WrappedPlay } from "./types"

export const MIN_GAMES = 1
export const MIN_DAY_PLAYERS = 50
export const PLAYER_IDS_SINCE = "2026-07-31"
export const WORD_STATS_SINCE = "2026-06-01"

const MS_PER_DAY = 24 * 60 * 60 * 1000

export const dayNumber = (dateKey: string) =>
    Date.UTC(
        Number(dateKey.slice(0, 4)),
        Number(dateKey.slice(5, 7)) - 1,
        Number(dateKey.slice(8, 10))
    ) / MS_PER_DAY

export const monthIndex = (dateKey: string) => Number(dateKey.slice(5, 7)) - 1

export const round = (value: number) => Math.round(value * 10) / 10

export const median = (sorted: number[]) => {
    if (sorted.length === 0) return 0
    const middle = Math.floor(sorted.length / 2)
    return sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2
}

const firstIndexAtLeast = (sorted: number[], value: number) => {
    let low = 0
    let high = sorted.length
    while (low < high) {
        const middle = (low + high) >> 1
        if (sorted[middle] < value) low = middle + 1
        else high = middle
    }
    return low
}

export const percentileIn = (sorted: number[], score: number) => {
    if (sorted.length === 0) return 0
    const below = firstIndexAtLeast(sorted, score)
    const equal = firstIndexAtLeast(sorted, score + 1) - below
    return ((below + equal / 2) / sorted.length) * 100
}

export const avaPercentile = (day: WrappedDay) =>
    day.players > 0
        ? ((day.players - day.avaBeaten - day.avaTied / 2) / day.players) * 100
        : 0

export const placeWord = (
    word: string,
    day: Pick<WrappedDay, "dateKey" | "size" | "letters">
): BoardWord | null => {
    const path = findPath({
        tiles: wordToTiles(word),
        letters: day.letters,
        size: day.size,
    })
    return path
        ? { word, dateKey: day.dateKey, size: day.size, letters: day.letters, path }
        : null
}

export const hasWordStats = (day: WrappedDay) =>
    day.dateKey >= WORD_STATS_SINCE && day.players >= MIN_DAY_PLAYERS

export const scoreAgainstAva = (
    play: Pick<WrappedPlay, "words" | "fairFight">,
    day: Pick<WrappedDay, "dateKey" | "seedWord" | "avasWords">
) => {
    const match = {
        opponentWords: day.avasWords,
        fairFight: play.fairFight,
        seedWord: day.seedWord,
        boardDate: day.dateKey,
    }
    return {
        score: scorePlayer({ words: play.words, match }),
        avaScore: day.avasWords
            ? scoreOpponent({ playerWords: play.words, match })
            : null,
    }
}

export const scoreAva = (day: WrappedDay) =>
    scoreSolo({
        words: day.avasWords ?? [],
        board: { seedWord: day.seedWord, boardDate: day.dateKey },
    })

export const dedupeDaily = (plays: WrappedPlay[]) => {
    const seen = new Set<string>()
    return plays.filter((play) => {
        if (play.mode !== "daily") return false
        if (play.playerId === null) return true
        const key = `${play.playerId}|${play.dateKey}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}

export const buildDays = (
    boards: WrappedBoard[],
    avas: Map<string, string[]>,
    daily: WrappedPlay[]
) => {
    const days = new Map<string, WrappedDay>()

    for (const board of boards) {
        days.set(board.dateKey, {
            dateKey: board.dateKey,
            size: board.size,
            letters: board.letters,
            seedWord: board.seedWord,
            avasWords: avas.get(board.dateKey) ?? null,
            players: 0,
            scores: [],
            plays: new Map(board.totalWords.map((word) => [word, 0])),
            avaBeaten: 0,
            avaTied: 0,
        })
    }

    for (const play of daily) {
        const day = days.get(play.dateKey)
        if (!day) continue

        const { score, avaScore } = scoreAgainstAva(play, day)
        day.players++
        day.scores.push(score)

        if (avaScore !== null) {
            if (score > avaScore) day.avaBeaten++
            else if (score === avaScore) day.avaTied++
        }

        for (const word of new Set(play.words)) {
            const plays = day.plays.get(word)
            if (plays !== undefined) day.plays.set(word, plays + 1)
        }
    }

    for (const day of days.values()) {
        day.scores.sort((a, b) => a - b)
    }

    return days
}
