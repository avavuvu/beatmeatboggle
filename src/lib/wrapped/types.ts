import type { PlayMode } from "../../../db/schema"

export const WRAPPED_YEAR = 2026
export const YEAR_START = `${WRAPPED_YEAR}-01-01`
export const YEAR_END = `${WRAPPED_YEAR + 1}-01-01`
export const WRAPPED_VERSION = 1

export type WrappedPlay = {
    playerId: string | null
    dateKey: string
    words: string[]
    fairFight: boolean
    hardMode: boolean
    mode: PlayMode
    country: string | null
    city: string | null
    createdAt: number | null
    challengedBy: string | null
}

export type WrappedBoard = {
    dateKey: string
    size: number
    letters: string[]
    totalWords: string[]
    seedWord: string | null
}

export type WrappedDay = {
    dateKey: string
    size: number
    letters: string[]
    seedWord: string | null
    avasWords: string[] | null
    players: number
    scores: number[]
    plays: Map<string, number>
    avaBeaten: number
    avaTied: number
}

export type BoardWord = {
    word: string
    dateKey: string
    size: number
    letters: string[]
    path: number[]
    score?: number
    avaScore?: number | null
    averageScore?: number
}

export type DifferentWord = {
    word: string
    days: number
    found: number
    averagePercentage: number
}

export type MissedWord = { word: string; days: number; averagePercentage: number }

export type WordCount = { word: string; count: number }

export type WordOfTheYear = { word: string; dateKey: string; percentage: number }

export type CommonWordEntry = { word: string; count: number; days: number }

export type LongestWordEntry = { word: string; dateKey: string; count: number }

export type WrappedGame = {
    dateKey: string
    size: number
    letters: string[]
    words: string[]
    score: number
    avaScore: number | null
    averageScore: number
    percentile: number
    rareWords: string[]
}

export type Matchup = { dateKey: string; score: number; avaScore: number }

export type Streak = { days: number; from: string; to: string }

export type VersusAva = {
    wins: number
    losses: number
    ties: number
    biggestWin: Matchup | null
    closestLoss: Matchup | null
    sharedWords: number
    wordsAvaMissed: number
    wordAvaFindsYouMiss: DifferentWord | null
    wordYouFindAvaMisses: DifferentWord | null
}

export type Wrapped = {
    version: number
    year: number
    games: number
    archiveGames: number
    firstGame: string
    lastGame: string
    words: number
    uniqueWords: number
    points: number
    letters: number
    gamesByMonth: Array<number>
    longestStreak: Streak
    currentStreak: number
    versusAva: VersusAva | null
    averagePercentile: number
    percentileByMonth: Array<number | null>
    firstTenPercentile: number | null
    lastTenPercentile: number | null
    highestScore: WrappedGame
    bestGame: WrappedGame
    worstGame: WrappedGame
    longestWord: BoardWord | null
    rarestFind: (BoardWord & { percentage: number }) | null
    topWords: Array<WordCount>
    wordOfTheYear: WordOfTheYear | null
    openingWord: WordCount | null
    seedWords: Array<BoardWord>
    hourHistogram: Array<number>
    hoursAreLocal: boolean
    hardModeGames: number
    fairFightGames: number
    challengesPlayed: number
    challengesAnswered: number
    featuredScores: Record<string, { score: number; avaScore: number | null }>
}

export type AvaDay = {
    dateKey: string
    size: number
    letters: string[]
    avaScore: number
    avaWords: string[]
    players: number
    beatPercentage: number
    medianScore: number
    averageScore: number
    topScore: number
}

export type AvaWrapped = Wrapped & {
    beatPercentage: number
    timesBeaten: number
    wordPlayersFindAvaMisses: MissedWord | null
    wordAvaFindsPlayersMiss: MissedWord | null
    bestDay: AvaDay | null
    worstDay: AvaDay | null
}

export type GrowthPoint = {
    dateKey: string
    games: number
    newPlayers: number | null
}

export type BoardSummary = {
    dateKey: string
    size: number
    letters: string[]
    players: number
    medianScore: number
    averageScore: number
    avaScore: number | null
}

export type CommunityWrapped = {
    version: number
    year: number
    games: number
    players: number
    countries: number
    days: number
    wordsSubmitted: number
    cities: number
    topCountries: Place[]
    topCities: Place[]
    bestCountry: Place | null
    bestCity: Place | null
    growth: Array<GrowthPoint>
    mostFoundWord: WordCount | null
    topCommonWords: CommonWordEntry[]
    longestWordEver: (BoardWord & { count: number; avaScore: number | null; averageScore: number }) | null
    topLongestWords: LongestWordEntry[]
    highestFindRateWord: { word: string; percentage: number; days: number } | null
    mostCommonUnfoundWord: (BoardWord & { zipf: number }) | null
    bestBoard: BoardSummary | null
    toughestBoard: BoardSummary | null
    seedWordFindPercentage: number
}

export type StaticAva = {
    beatPercentage: number
    timesBeaten: number
    bestDay: Omit<AvaDay, "avaWords">
    worstDay: Omit<AvaDay, "avaWords">
}

export type StaticCommunity = Omit<
    CommunityWrapped,
    "bestCountry" | "bestCity" | "mostFoundWord" | "longestWordEver" | "bestBoard" | "toughestBoard"
> & {
    bestCountry: Place
    bestCity: Place
    mostFoundWord: WordCount
    longestWordEver: BoardWord & { count: number; avaScore: number | null; averageScore: number }
    bestBoard: BoardSummary
    toughestBoard: BoardSummary
}

export type StaticWrapped = {
    community: StaticCommunity
    ava: StaticAva
    countries: Place[]
}

export type Place = {
    country: string
    city: string | null
    games: number
    players: number
    averagePercentile: number
    at: [lat: number, long: number] | null
}

export type PlacesWrapped = {
    version: number
    year: number
    countries: Place[]
    cities: Place[]
}

export type CompactCityTuple = [
    city: string,
    countryIndex: number,
    games: number,
    players: number,
    averagePercentile: number,
    lat?: number,
    long?: number,
]

export type CompactCities = {
    countries: string[]
    cities: CompactCityTuple[]
}
