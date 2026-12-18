import {
    hasWordStats,
    median,
    MIN_DAY_PLAYERS,
    PLAYER_IDS_SINCE,
    placeWord,
    round,
    scoreAva,
} from "./days"
import { buildWrapped } from "./player"
import { summarisePlaces } from "./places"
import {
    WRAPPED_VERSION,
    WRAPPED_YEAR,
    type AvaDay,
    type AvaWrapped,
    type BoardSummary,
    type CommunityWrapped,
    type BoardWord,
    type MissedWord,
    type PlacesWrapped,
    type WrappedDay,
    type WrappedPlay,
} from "./types"

const FIND_RATE_MIN_DAYS = 10
const MISSED_MIN_DAYS = 2

const byDate = (days: Map<string, WrappedDay>) =>
    [...days.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey))

const extreme = <T>(items: T[], isBetter: (a: T, b: T) => boolean) =>
    items.reduce<T | null>(
        (best, item) => (best === null || isBetter(item, best) ? item : best),
        null
    )

const averageScore = (scores: number[]) =>
    scores.length > 0
        ? round(scores.reduce((total, score) => total + score, 0) / scores.length)
        : 0

const toBoardSummary = (day: WrappedDay): BoardSummary => ({
    dateKey: day.dateKey,
    size: day.size,
    letters: day.letters,
    players: day.players,
    medianScore: median(day.scores),
    averageScore: averageScore(day.scores),
    avaScore: day.avasWords ? scoreAva(day) : null,
})

export const GROWTH_UNTIL = "2026-12-01"

const findGrowth = (daily: WrappedPlay[], days: WrappedDay[]) => {
    const firstSeen = new Map<string, string>()

    for (const play of daily) {
        if (play.playerId === null) continue
        const seen = firstSeen.get(play.playerId)
        if (!seen || play.dateKey < seen) firstSeen.set(play.playerId, play.dateKey)
    }

    const newPlayers = new Map<string, number>()
    for (const dateKey of firstSeen.values()) {
        newPlayers.set(dateKey, (newPlayers.get(dateKey) ?? 0) + 1)
    }

    return days
        .filter((day) => day.players > 0 && day.dateKey < GROWTH_UNTIL)
        .map((day) => ({
            dateKey: day.dateKey,
            games: day.players,
            newPlayers:
                day.dateKey >= PLAYER_IDS_SINCE
                    ? (newPlayers.get(day.dateKey) ?? 0)
                    : null,
        }))
}

const TOP_WORDS = 10

const findWordRecords = (
    days: WrappedDay[],
    zipfOf: (word: string) => number
) => {
    const totals = new Map<string, { plays: number; players: number; days: number }>()
    const longestByWord = new Map<
        string,
        { count: number; bestDay: WrappedDay; bestPlays: number }
    >()
    let unfound: (BoardWord & { zipf: number }) | null = null

    for (const day of days) {
        if (!hasWordStats(day)) continue

        for (const [word, plays] of day.plays) {
            const total = totals.get(word) ?? { plays: 0, players: 0, days: 0 }
            total.plays += plays
            total.players += day.players
            total.days++
            totals.set(word, total)

            if (plays > 0) {
                const entry = longestByWord.get(word)
                if (!entry) {
                    longestByWord.set(word, { count: plays, bestDay: day, bestPlays: plays })
                } else {
                    entry.count += plays
                    if (plays > entry.bestPlays) {
                        entry.bestDay = day
                        entry.bestPlays = plays
                    }
                }
            }

            if (plays === 0) {
                const zipf = zipfOf(word)
                if (unfound && zipf <= unfound.zipf) continue
                const placed = placeWord(word, day)
                if (placed) unfound = { ...placed, zipf }
            }
        }
    }

    const entries = [...totals]
    const playedEntries = entries.filter(([, total]) => total.plays > 0)
    const mostFoundEntry = extreme(playedEntries, ([, a], [, b]) => a.plays > b.plays)
    const mostFound = mostFoundEntry && {
        word: mostFoundEntry[0],
        count: mostFoundEntry[1].plays,
    }

    const byLength = new Map<number, { word: string; count: number; days: number }>()
    for (const [word, total] of playedEntries) {
        const current = byLength.get(word.length)
        if (
            !current ||
            total.plays > current.count ||
            (total.plays === current.count && word.localeCompare(current.word) < 0)
        ) {
            byLength.set(word.length, { word, count: total.plays, days: total.days })
        }
    }

    const topCommonWords = [...byLength.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, entry]) => entry)

    const rankedLongest = [...longestByWord.entries()].sort(
        ([wordA, a], [wordB, b]) =>
            wordB.length - wordA.length || b.count - a.count || wordA.localeCompare(wordB)
    )

    const topLongestWords = rankedLongest
        .slice(0, TOP_WORDS)
        .map(([word, { count, bestDay }]) => ({ word, dateKey: bestDay.dateKey, count }))

    let longestWordEver: CommunityWrapped["longestWordEver"] = null
    for (const [word, { count, bestDay }] of rankedLongest) {
        const placed = placeWord(word, bestDay)
        if (placed) {
            longestWordEver = {
                ...placed,
                count,
                avaScore: bestDay.avasWords ? scoreAva(bestDay) : null,
                averageScore: averageScore(bestDay.scores),
            }
            break
        }
    }

    const highestRate = extreme(
        entries.filter(([, total]) => total.days >= FIND_RATE_MIN_DAYS),
        ([, a], [, b]) => a.plays / a.players > b.plays / b.players
    )

    return {
        mostFoundWord: mostFound && { word: mostFound.word, count: mostFound.count },
        topCommonWords,
        longestWordEver,
        topLongestWords,
        highestFindRateWord: highestRate && {
            word: highestRate[0],
            percentage: round((highestRate[1].plays / highestRate[1].players) * 100),
            days: highestRate[1].days,
        },
        mostCommonUnfoundWord: unfound,
    }
}

const findSeedWordFindPercentage = (days: WrappedDay[]) => {
    let plays = 0
    let players = 0

    for (const day of days) {
        if (!hasWordStats(day) || !day.seedWord) continue
        const found = day.plays.get(day.seedWord)
        if (found === undefined) continue
        plays += found
        players += day.players
    }

    return players > 0 ? round((plays / players) * 100) : 0
}

export const buildCommunity = (
    daily: WrappedPlay[],
    days: Map<string, WrappedDay>,
    zipfOf: (word: string) => number,
    places: PlacesWrapped
): CommunityWrapped => {
    const sorted = byDate(days)
    const played = daily.filter((play) => days.has(play.dateKey))

    const boards = sorted.filter(
        (day) => day.size === 4 && day.players >= MIN_DAY_PLAYERS
    )

    return {
        version: WRAPPED_VERSION,
        year: WRAPPED_YEAR,
        games: played.length,
        players: new Set(played.map((play) => play.playerId).filter(Boolean)).size,
        days: sorted.filter((day) => day.players > 0).length,
        wordsSubmitted: played.reduce((total, play) => total + play.words.length, 0),
        ...summarisePlaces(places),
        growth: findGrowth(played, sorted),
        ...findWordRecords(sorted, zipfOf),
        bestBoard: (() => {
            const day = extreme(boards, (a, b) => median(a.scores) > median(b.scores))
            return day && toBoardSummary(day)
        })(),
        toughestBoard: (() => {
            const day = extreme(boards, (a, b) => median(a.scores) < median(b.scores))
            return day && toBoardSummary(day)
        })(),
        seedWordFindPercentage: findSeedWordFindPercentage(sorted),
    }
}

const findAvaMissedWords = (days: WrappedDay[]) => {
    const playersFind = new Map<string, { weight: number; rate: number; days: number }>()
    const avaFinds = new Map<string, { weight: number; rate: number; days: number }>()

    const add = (
        totals: typeof playersFind,
        word: string,
        weight: number,
        rate: number
    ) => {
        const total = totals.get(word) ?? { weight: 0, rate: 0, days: 0 }
        total.weight += weight
        total.rate += rate
        total.days++
        totals.set(word, total)
    }

    for (const day of days) {
        if (!hasWordStats(day) || !day.avasWords) continue
        const avasWords = new Set(day.avasWords)

        for (const [word, plays] of day.plays) {
            const rate = plays / day.players
            if (avasWords.has(word)) add(avaFinds, word, 1 - rate, rate)
            else add(playersFind, word, rate, rate)
        }
    }

    const heaviest = (totals: typeof playersFind): MissedWord | null => {
        const best = extreme(
            [...totals].filter(([, total]) => total.days >= MISSED_MIN_DAYS),
            ([, a], [, b]) => a.weight > b.weight
        )
        return (
            best && {
                word: best[0],
                days: best[1].days,
                averagePercentage: round((best[1].rate / best[1].days) * 100),
            }
        )
    }

    return {
        wordPlayersFindAvaMisses: heaviest(playersFind),
        wordAvaFindsPlayersMiss: heaviest(avaFinds),
    }
}

const toAvaDay = (day: WrappedDay): AvaDay => ({
    dateKey: day.dateKey,
    size: day.size,
    letters: day.letters,
    avaScore: scoreAva(day),
    avaWords: day.avasWords ?? [],
    players: day.players,
    beatPercentage: round((day.avaBeaten / day.players) * 100),
    medianScore: median(day.scores),
    averageScore: averageScore(day.scores),
    topScore: day.scores.at(-1) ?? 0,
})

export const buildAvaWrapped = (
    days: Map<string, WrappedDay>
): AvaWrapped | null => {
    const sorted = byDate(days).filter((day) => day.avasWords !== null)

    const plays: WrappedPlay[] = sorted.map((day) => ({
        playerId: null,
        dateKey: day.dateKey,
        words: day.avasWords ?? [],
        fairFight: false,
        hardMode: false,
        mode: "daily",
        country: null,
        city: null,
        createdAt: null,
        challengedBy: null,
    }))

    const wrapped = buildWrapped(plays, days, { isAva: true })
    if (!wrapped) return null

    const counted = sorted.filter((day) => day.players >= MIN_DAY_PLAYERS)
    const rate = (day: WrappedDay) => day.avaBeaten / day.players
    const beaten = sorted.reduce((total, day) => total + day.avaBeaten, 0)
    const players = sorted.reduce((total, day) => total + day.players, 0)

    const bestDay = extreme(
        counted,
        (a, b) => rate(a) < rate(b) || (rate(a) === rate(b) && a.players > b.players)
    )
    const worstDay = extreme(
        counted,
        (a, b) => rate(a) > rate(b) || (rate(a) === rate(b) && a.players > b.players)
    )

    return {
        ...wrapped,
        beatPercentage: players > 0 ? round((beaten / players) * 100) : 0,
        timesBeaten: beaten,
        ...findAvaMissedWords(sorted),
        bestDay: bestDay && toAvaDay(bestDay),
        worstDay: worstDay && toAvaDay(worstDay),
    }
}
