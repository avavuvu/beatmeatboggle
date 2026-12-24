import { and, asc, avg, desc, eq, gte } from "drizzle-orm"
import { db } from "../../../db"
import {
    avasWords,
    boards,
    playerWords,
    type PlayMode,
} from "../../../db/schema"
import { HARD_MODE_OFFER, type RecentRecord } from "../constants"
import { tallyRecord } from "./record"
import { scorePlayer } from "../game/scoring"
import { getOrCreateBoard } from "./board"
import { loadDirtyWordsFromDisk } from "./dictionary"
import { getGameDateKey } from "./gameDate"
import { isValidDateKey } from "../dates"
import { PlayError, validatePlay, type PlaySubmission } from "./validatePlay"

export {
    PlayError,
    validatePlay,
    type PlaySubmission,
    type ValidPlay,
} from "./validatePlay"

export type RecordedPlay = {
    mode: PlayMode
    words: string[]
    score: number
    recorded: boolean
    hardMode: boolean
}

export type DailyAverage = {
    average: number
    hardModeAverage: boolean
}

const queryDailyAverage = async (
    dateKey: string,
    onlyHardMode: boolean
): Promise<number | null> => {
    const [{ average }] = await db
        .select({ average: avg(playerWords.score) })
        .from(playerWords)
        .where(
            and(
                eq(playerWords.dateKey, dateKey),
                eq(playerWords.mode, "daily"),
                gte(playerWords.score, 0),
                ...(onlyHardMode ? [eq(playerWords.hardMode, true)] : [])
            )
        )
    return average === null ? null : Number(average)
}

export const dailyAverage = async (
    dateKey: string,
    hardMode = false
): Promise<DailyAverage> => {
    if (hardMode) {
        const hardAverage = await queryDailyAverage(dateKey, true)
        if (hardAverage !== null) {
            return { average: hardAverage, hardModeAverage: true }
        }
    }
    return {
        average: (await queryDailyAverage(dateKey, false)) ?? 0,
        hardModeAverage: false,
    }
}

export const recentRecord = async (playerId: string): Promise<RecentRecord> => {
    const games = await db
        .selectDistinctOn([playerWords.dateKey], {
            dateKey: playerWords.dateKey,
            words: playerWords.words,
            fairFight: playerWords.fairFight,
            avasWords: avasWords.words,
            seedWord: boards.seedWord,
        })
        .from(playerWords)
        .innerJoin(avasWords, eq(avasWords.dateKey, playerWords.dateKey))
        .leftJoin(boards, eq(boards.dateKey, playerWords.dateKey))
        .where(
            and(
                eq(playerWords.playerId, playerId),
                eq(playerWords.mode, "daily")
            )
        )
        .orderBy(desc(playerWords.dateKey), asc(playerWords.createdAt))
        .limit(HARD_MODE_OFFER.window)

    await loadDirtyWordsFromDisk()
    return tallyRecord(games)
}

export const recordPlay = async (
    body: PlaySubmission,
    geo: { country: string | null; city: string | null }
): Promise<RecordedPlay> => {
    const today = getGameDateKey()
    if (typeof body.dateKey !== "string" || !isValidDateKey(body.dateKey))
        throw new PlayError("Invalid dateKey", 400)
    if (body.dateKey > today)
        throw new PlayError("Board not available yet", 400)

    const board = await getOrCreateBoard(body.dateKey)
    const {
        dateKey,
        words,
        fairFight,
        hardMode,
        playerId,
        challengedBy,
        mode,
    } = validatePlay(body, today, board.totalWords)

    await loadDirtyWordsFromDisk()
    const [ava] = await db
        .select({ words: avasWords.words })
        .from(avasWords)
        .where(eq(avasWords.dateKey, dateKey))
    const score = scorePlayer({
        words,
        match: {
            opponentWords: ava?.words ?? null,
            fairFight,
            seedWord: board.seedWord,
            boardDate: dateKey,
        },
    })

    if (words.length === 0 && playerId === null) {
        return { mode, words, score, recorded: false, hardMode }
    }

    if (mode === "daily" && playerId !== null) {
        const [existing] = await db
            .select({ id: playerWords.id })
            .from(playerWords)
            .where(
                and(
                    eq(playerWords.dateKey, dateKey),
                    eq(playerWords.playerId, playerId),
                    eq(playerWords.mode, "daily")
                )
            )
            .limit(1)
        if (existing) {
            return { mode, words, score, recorded: false, hardMode }
        }
    }

    await db.insert(playerWords).values({
        dateKey,
        words,
        score,
        fairFight,
        hardMode,
        country: geo.country,
        city: geo.city,
        playerId,
        challengedBy,
        mode,
    })

    return { mode, words, score, recorded: true, hardMode }
}
