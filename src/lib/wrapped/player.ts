import {
    avaPercentile,
    dayNumber,
    hasWordStats,
    monthIndex,
    placeWord,
    percentileIn,
    round,
    scoreAgainstAva,
    scoreAva,
} from "./days"
import {
    WRAPPED_VERSION,
    WRAPPED_YEAR,
    type BoardWord,
    type DifferentWord,
    type Matchup,
    type Streak,
    type WordCount,
    type WordOfTheYear,
    type Wrapped,
    type WrappedDay,
    type WrappedGame,
    type WrappedPlay,
} from "./types"

const TOP_WORDS = 10
const WORD_OF_YEAR_MIN_LENGTH = 5
const WORD_OF_YEAR_MAX_LENGTH = 9
const WORD_OF_YEAR_POOL = 5
const QUIRKY_LETTERS = new Set("bgkpwzjqxv")
const QUIRKY_PATTERNS = /(oo|bb|gg|pp|zz|dd|ff|ck|sh|ch|mp|nk|ng|stle|gle|ble|dle|tle|zle)/
const IMPROVEMENT_WINDOW = 10
const DIFFERENT_MIN_DAYS = 2

type ScoredGame = {
    play: WrappedPlay
    day: WrappedDay
    score: number
    avaScore: number | null
    percentile: number
}

const byLengthThenAlphabet = (a: string, b: string) =>
    b.length - a.length || a.localeCompare(b)

const topCounts = (counts: Map<string, number>, limit: number) =>
    [...counts]
        .sort(([a, x], [b, y]) => y - x || byLengthThenAlphabet(a, b))
        .slice(0, limit)
        .map(([word, count]) => ({ word, count }))

const increment = (counts: Map<string, number>, key: string) =>
    counts.set(key, (counts.get(key) ?? 0) + 1)

const average = (values: number[]) =>
    values.length > 0
        ? values.reduce((total, value) => total + value, 0) / values.length
        : null

const roundOrNull = (value: number | null) =>
    value === null ? null : round(value)

export const findStreaks = (
    dateKeys: string[],
    lastDateKey: string
): { longest: Streak; current: number } => {
    let longest: Streak = { days: 0, from: "", to: "" }
    let start = 0

    for (let index = 0; index < dateKeys.length; index++) {
        const continues =
            index > 0 &&
            dayNumber(dateKeys[index]) - dayNumber(dateKeys[index - 1]) === 1
        if (!continues) start = index

        const days = index - start + 1
        if (days > longest.days) {
            longest = { days, from: dateKeys[start], to: dateKeys[index] }
        }
    }

    const last = dateKeys.at(-1)
    const isCurrent =
        last !== undefined && dayNumber(lastDateKey) - dayNumber(last) <= 1

    return { longest, current: isCurrent ? dateKeys.length - start : 0 }
}

const rarestInGame = (play: WrappedPlay, day: WrappedDay, limit = 3) => {
    const unique = [...new Set(play.words)]
    if (hasWordStats(day)) {
        const known = unique.filter((word) => day.plays.has(word))
        if (known.length > 0) {
            return known
                .sort(
                    (a, b) =>
                        (day.plays.get(a) ?? Infinity) - (day.plays.get(b) ?? Infinity) ||
                        byLengthThenAlphabet(a, b)
                )
                .slice(0, limit)
        }
    }
    return unique.sort(byLengthThenAlphabet).slice(0, limit)
}

const toGame = ({ day, play, score, avaScore, percentile }: ScoredGame): WrappedGame => ({
    dateKey: day.dateKey,
    size: day.size,
    letters: day.letters,
    words: play.words,
    score,
    avaScore,
    averageScore: round(average(day.scores) ?? 0),
    percentile: round(percentile),
    rareWords: rarestInGame(play, day),
})

type DifferenceTotal = { days: number; found: number; fieldRate: number }

const addDifference = (
    totals: Map<string, DifferenceTotal>,
    word: string,
    isFound: boolean,
    fieldRate: number
) => {
    const total = totals.get(word) ?? { days: 0, found: 0, fieldRate: 0 }
    total.days++
    if (isFound) total.found++
    total.fieldRate += fieldRate
    totals.set(word, total)
}

export const pickDifferent = (
    totals: Map<string, DifferenceTotal>,
    side: "ava" | "player"
): DifferentWord | null => {
    let best: DifferentWord | null = null
    let bestExcess = 0

    for (const [word, total] of totals) {
        const excess =
            side === "ava"
                ? total.fieldRate - total.found
                : total.found - total.fieldRate
        const count = side === "ava" ? total.days - total.found : total.found
        if (count < DIFFERENT_MIN_DAYS || excess <= 0) continue

        if (
            !best ||
            excess > bestExcess ||
            (excess === bestExcess && byLengthThenAlphabet(word, best.word) < 0)
        ) {
            best = {
                word,
                days: total.days,
                found: total.found,
                averagePercentage: round((total.fieldRate / total.days) * 100),
            }
            bestExcess = excess
        }
    }

    return best
}

const findVersusAva = (games: ScoredGame[]) => {
    let wins = 0
    let losses = 0
    let ties = 0
    let biggestWin: Matchup | null = null
    let closestLoss: Matchup | null = null
    let sharedWords = 0
    let wordsAvaMissed = 0
    const avaFound = new Map<string, DifferenceTotal>()
    const avaMissed = new Map<string, DifferenceTotal>()

    for (const { play, day, score, avaScore } of games) {
        if (avaScore === null || day.avasWords === null) continue

        const matchup = { dateKey: day.dateKey, score, avaScore }
        const margin = score - avaScore

        if (margin > 0) {
            wins++
            if (!biggestWin || margin > biggestWin.score - biggestWin.avaScore)
                biggestWin = matchup
        } else if (margin < 0) {
            losses++
            if (
                !closestLoss ||
                margin > closestLoss.score - closestLoss.avaScore
            )
                closestLoss = matchup
        } else {
            ties++
        }

        const avasWords = new Set(day.avasWords)
        const playerWords = new Set(play.words)

        for (const word of playerWords) {
            if (avasWords.has(word)) sharedWords++
            else wordsAvaMissed++
        }

        if (!hasWordStats(day)) continue

        for (const [word, plays] of day.plays) {
            addDifference(
                avasWords.has(word) ? avaFound : avaMissed,
                word,
                playerWords.has(word),
                plays / day.players
            )
        }
    }

    return {
        wins,
        losses,
        ties,
        biggestWin,
        closestLoss,
        sharedWords,
        wordsAvaMissed,
        wordAvaFindsYouMiss: pickDifferent(avaFound, "ava"),
        wordYouFindAvaMisses: pickDifferent(avaMissed, "player"),
    }
}

const findRarest = (games: ScoredGame[]) => {
    let rarest: (BoardWord & { percentage: number }) | null = null

    for (const { play, day, score, avaScore } of games) {
        if (!hasWordStats(day)) continue

        for (const word of play.words) {
            const plays = day.plays.get(word)
            if (plays === undefined) continue

            const percentage = (plays / day.players) * 100
            if (
                rarest &&
                (percentage > rarest.percentage ||
                    (percentage === rarest.percentage &&
                        word.length <= rarest.word.length))
            )
                continue

            const placed = placeWord(word, day)
            if (placed) {
                rarest = {
                    ...placed,
                    score,
                    avaScore,
                    averageScore: round(average(day.scores) ?? 0),
                    percentage,
                }
            }
        }
    }

    return rarest && { ...rarest, percentage: round(rarest.percentage) }
}

const isInflected = (word: string, isWord?: (candidate: string) => boolean) => {
    if (!isWord) return false
    if (word.endsWith("s") && !word.endsWith("ss")) {
        if (isWord(word.slice(0, -1))) return true
        if (word.endsWith("es") && isWord(word.slice(0, -2))) return true
        if (word.endsWith("ies") && isWord(`${word.slice(0, -3)}y`)) return true
    }
    if (word.endsWith("ed")) {
        if (isWord(word.slice(0, -2)) || isWord(word.slice(0, -1))) return true
        if (word.endsWith("ied") && isWord(`${word.slice(0, -3)}y`)) return true
    }
    if (word.endsWith("ing")) {
        if (isWord(word.slice(0, -3)) || isWord(`${word.slice(0, -3)}e`)) return true
    }
    return false
}

const phoneticQuirk = (word: string) => {
    let score = 1
    for (const ch of word) {
        if (QUIRKY_LETTERS.has(ch)) score += 0.7
    }
    if (QUIRKY_PATTERNS.test(word)) score += 1.2
    if (word.length >= 6 && word.length <= 8) score += 0.6
    return score
}

const hashSeed = (value: string) => {
    let hash = 2166136261
    for (let index = 0; index < value.length; index++) {
        hash ^= value.charCodeAt(index)
        hash = Math.imul(hash, 16777619)
    }
    return hash >>> 0
}

const findWordOfTheYear = (
    games: ScoredGame[],
    options: {
        playerId?: string | null
        zipfOf?: (word: string) => number
        isWord?: (word: string) => boolean
        isDirty?: (word: string) => boolean
    }
): WordOfTheYear | null => {
    const bestOccurrence = new Map<string, { dateKey: string; rate: number }>()

    for (const { play, day } of games) {
        for (const word of new Set(play.words)) {
            if (options.isDirty?.(word)) continue
            const plays = hasWordStats(day) ? day.plays.get(word) : undefined
            const rate = plays !== undefined ? plays / day.players : 0.5
            const prev = bestOccurrence.get(word)
            if (!prev || rate < prev.rate) {
                bestOccurrence.set(word, { dateKey: day.dateKey, rate })
            }
        }
    }

    if (bestOccurrence.size === 0) return null

    const scorePool = (
        filter: (word: string, zipf: number | null) => boolean,
        useZipf: boolean
    ) => {
        const list: Array<{ word: string; dateKey: string; rate: number; score: number }> = []
        for (const [word, { dateKey, rate }] of bestOccurrence) {
            const zipf = options.zipfOf ? options.zipfOf(word) : null
            if (!filter(word, zipf)) continue
            const rarityBoost = 1 + Math.max(0, 1 - rate * 4)
            const zipfBonus = useZipf && zipf !== null ? Math.max(0, 1.5 - Math.abs(zipf - 3.1)) : 0
            list.push({
                word,
                dateKey,
                rate,
                score: (phoneticQuirk(word) + zipfBonus) * rarityBoost,
            })
        }
        return list.sort((a, b) => b.score - a.score || byLengthThenAlphabet(a.word, b.word))
    }

    let candidates = scorePool(
        (word, zipf) =>
            word.length >= WORD_OF_YEAR_MIN_LENGTH &&
            word.length <= WORD_OF_YEAR_MAX_LENGTH &&
            !isInflected(word, options.isWord) &&
            (zipf === null || (zipf >= 2.2 && zipf <= 4.2)),
        true
    )

    if (candidates.length === 0) {
        candidates = scorePool((word) => word.length >= WORD_OF_YEAR_MIN_LENGTH, false)
    }

    if (candidates.length === 0) {
        candidates = scorePool(() => true, false)
    }

    if (candidates.length === 0) return null

    const pool = candidates.slice(0, WORD_OF_YEAR_POOL)
    const picked = pool[hashSeed(options.playerId ?? games[0].day.dateKey) % pool.length]
    return {
        word: picked.word,
        dateKey: picked.dateKey,
        percentage: round(picked.rate * 100),
    }
}

const findLongestWord = (games: ScoredGame[]) => {
    let longest: BoardWord | null = null

    for (const { play, day, score, avaScore } of games) {
        for (const word of play.words) {
            if (longest && word.length <= longest.word.length) continue
            const placed = placeWord(word, day)
            if (placed) {
                longest = {
                    ...placed,
                    score,
                    avaScore,
                    averageScore: round(average(day.scores) ?? 0),
                }
            }
        }
    }

    return longest
}

const hourFormatters = new Map<string, Intl.DateTimeFormat | null>()

const formatterFor = (timeZone: string) => {
    if (!hourFormatters.has(timeZone)) {
        try {
            hourFormatters.set(
                timeZone,
                new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" })
            )
        } catch {
            hourFormatters.set(timeZone, null)
        }
    }
    return hourFormatters.get(timeZone) ?? null
}

const hourIn = (timestampMs: number, formatter: Intl.DateTimeFormat | null) =>
    formatter ? Number(formatter.format(timestampMs)) % 24 : new Date(timestampMs).getUTCHours()

export const buildWrapped = (
    plays: WrappedPlay[],
    days: Map<string, WrappedDay>,
    {
        challengesAnswered = 0,
        isAva = false,
        featuredDates = new Set<string>(),
        timezone = null,
        playerId = null,
        zipfOf,
        isWord,
        isDirty,
    }: {
        challengesAnswered?: number
        isAva?: boolean
        featuredDates?: Set<string>
        timezone?: string | null
        playerId?: string | null
        zipfOf?: (word: string) => number
        isWord?: (word: string) => boolean
        isDirty?: (word: string) => boolean
    } = {}
): Wrapped | null => {
    const firstByDate = new Map<string, WrappedPlay>()
    const archiveDates = new Set<string>()
    let challengesPlayed = 0

    for (const play of plays) {
        if (play.mode === "archive") archiveDates.add(play.dateKey)
        if (play.mode === "challenge") challengesPlayed++
        if (play.mode === "daily" && !firstByDate.has(play.dateKey))
            firstByDate.set(play.dateKey, play)
    }

    const games: ScoredGame[] = []

    for (const play of firstByDate.values()) {
        const day = days.get(play.dateKey)
        if (!day) continue

        if (isAva) {
            games.push({
                play,
                day,
                score: scoreAva(day),
                avaScore: null,
                percentile: avaPercentile(day),
            })
        } else {
            const { score, avaScore } = scoreAgainstAva(play, day)
            games.push({
                play,
                day,
                score,
                avaScore,
                percentile: percentileIn(day.scores, score),
            })
        }
    }

    if (games.length === 0) return null

    games.sort((a, b) => a.day.dateKey.localeCompare(b.day.dateKey))

    const lastDateKey = [...days.keys()].reduce((a, b) => (a > b ? a : b))
    const dateKeys = games.map(({ day }) => day.dateKey)
    const { longest, current } = findStreaks(dateKeys, lastDateKey)

    const gamesByMonth = Array<number>(12).fill(0)
    const percentilesByMonth = Array.from({ length: 12 }, () => Array<number>())
    const hourHistogram = Array<number>(24).fill(0)
    const hourFormatter = timezone ? formatterFor(timezone) : null
    const wordCounts = new Map<string, number>()
    const openers = new Map<string, number>()
    const seedWords: BoardWord[] = []
    let words = 0
    let letters = 0
    let points = 0

    for (const { play, day, score, percentile } of games) {
        const month = monthIndex(day.dateKey)
        gamesByMonth[month]++
        percentilesByMonth[month].push(percentile)
        points += score
        words += play.words.length

        if (play.createdAt !== null) hourHistogram[hourIn(play.createdAt, hourFormatter)]++
        if (play.words[0]) increment(openers, play.words[0])

        for (const word of play.words) {
            letters += word.length
            increment(wordCounts, word)
            if (word === day.seedWord) {
                const placed = placeWord(word, day)
                if (placed) seedWords.push(placed)
            }
        }
    }

    const percentiles = games.map(({ percentile }) => percentile)
    const hasImprovement = games.length >= IMPROVEMENT_WINDOW * 2
    const [opener] = topCounts(openers, 1)
    const featuredScores: Record<string, { score: number; avaScore: number | null }> = {}
    for (const { day, score, avaScore } of games) {
        if (featuredDates.has(day.dateKey)) featuredScores[day.dateKey] = { score, avaScore }
    }

    return {
        version: WRAPPED_VERSION,
        year: WRAPPED_YEAR,
        games: games.length,
        archiveGames: archiveDates.size,
        firstGame: dateKeys[0],
        lastGame: dateKeys.at(-1)!,
        words,
        uniqueWords: wordCounts.size,
        points,
        letters,
        gamesByMonth,
        longestStreak: longest,
        currentStreak: current,
        versusAva: isAva ? null : findVersusAva(games),
        averagePercentile: round(average(percentiles)!),
        percentileByMonth: percentilesByMonth.map((month) =>
            roundOrNull(average(month))
        ),
        firstTenPercentile: hasImprovement
            ? roundOrNull(average(percentiles.slice(0, IMPROVEMENT_WINDOW)))
            : null,
        lastTenPercentile: hasImprovement
            ? roundOrNull(average(percentiles.slice(-IMPROVEMENT_WINDOW)))
            : null,
        highestScore: toGame(
            games.reduce((best, game) =>
                game.score > best.score ||
                (game.score === best.score && game.percentile > best.percentile)
                    ? game
                    : best
            )
        ),
        bestGame: toGame(
            games.reduce((best, game) =>
                game.percentile > best.percentile ||
                (game.percentile === best.percentile && game.score > best.score)
                    ? game
                    : best
            )
        ),
        worstGame: toGame(
            games.reduce((worst, game) =>
                game.percentile < worst.percentile ||
                (game.percentile === worst.percentile && game.score < worst.score)
                    ? game
                    : worst
            )
        ),
        longestWord: findLongestWord(games),
        rarestFind: findRarest(games),
        topWords: topCounts(wordCounts, TOP_WORDS),
        wordOfTheYear: findWordOfTheYear(games, { playerId, zipfOf, isWord, isDirty }),
        openingWord: opener && opener.count >= 2 ? opener : null,
        seedWords,
        hourHistogram,
        hoursAreLocal: hourFormatter !== null,
        hardModeGames: games.filter(({ play }) => play.hardMode).length,
        fairFightGames: games.filter(({ play }) => play.fairFight).length,
        challengesPlayed,
        challengesAnswered,
        featuredScores,
    }
}
