import type { NeonQueryFunction } from "@neondatabase/serverless"
import dictionaryManager from "../dictionary/DictionaryManager"
import { dirtyWords } from "../dictionary/dirtyWords"
import { loadDictionaryFromDisk, loadDirtyWordsFromDisk } from "./dictionary"
import { buildDays, dedupeDaily, MIN_GAMES, PLAYER_IDS_SINCE } from "../wrapped/days"
import { buildWrapped } from "../wrapped/player"
import {
    WRAPPED_YEAR,
    type StaticWrapped,
    type Wrapped,
    type WrappedBoard,
    type WrappedPlay,
} from "../wrapped/types"

type Sql = NeonQueryFunction<false, false>
type Row = Record<string, any>

export const YEAR_START = `${WRAPPED_YEAR}-01-01`
export const YEAR_END = `${WRAPPED_YEAR + 1}-01-01`

export const toBoard = (row: Row): WrappedBoard => ({
    dateKey: row.date_key,
    size: row.size,
    letters: row.letters,
    totalWords: row.total_words,
    seedWord: row.seed_word,
})

export const toPlay = (row: Row): WrappedPlay => ({
    playerId: row.player_id,
    dateKey: row.date_key,
    words: row.words,
    fairFight: row.fair_fight,
    hardMode: row.hard_mode,
    mode: row.mode,
    country: row.country,
    city: row.city,
    createdAt: row.created_ms,
    challengedBy: row.challenged_by,
})

export const featuredDatesOf = ({ ava, community }: StaticWrapped) =>
    new Set([
        ava.bestDay.dateKey,
        ava.worstDay.dateKey,
        community.bestBoard.dateKey,
        community.toughestBoard.dateKey,
        community.longestWordEver.dateKey,
    ])

export const buildOnePlayer = async (
    sql: Sql,
    playerId: string,
    staticData: StaticWrapped,
    maxDays: number
): Promise<Wrapped | null> => {
    const dateRows = await sql`
        select distinct date_key from player_words
        where player_id = ${playerId} and mode = 'daily'
            and date_key >= ${PLAYER_IDS_SINCE} and date_key < ${YEAR_END}
    `
    const dates: string[] = dateRows.map((row) => row.date_key)
    if (dates.length < MIN_GAMES || dates.length > maxDays) return null

    await Promise.all([loadDirtyWordsFromDisk(), loadDictionaryFromDisk()])

    const [boardRows, avaRows, dayRows, ownRows, [{ answered }]] = await Promise.all([
        sql`
            select date_key, size, letters, total_words, seed_word from boards
            where date_key = any(${dates})
                or date_key = (select max(date_key) from boards where date_key < ${YEAR_END})
        `,
        sql`select date_key, words from avas_words where date_key = any(${dates})`,
        sql`
            select player_id, date_key, words, fair_fight, hard_mode, mode, country, city, challenged_by,
                (extract(epoch from created_at) * 1000)::float8 as created_ms
            from player_words
            where date_key = any(${dates}) and mode = 'daily'
            order by created_at, id
        `,
        sql`
            select player_id, date_key, words, fair_fight, hard_mode, mode, country, city, challenged_by,
                (extract(epoch from created_at) * 1000)::float8 as created_ms
            from player_words
            where player_id = ${playerId} and date_key >= ${PLAYER_IDS_SINCE} and date_key < ${YEAR_END}
            order by created_at, id
        `,
        sql`
            select count(*)::int as answered from player_words
            where challenged_by = ${playerId} and mode = 'challenge'
                and date_key >= ${YEAR_START} and date_key < ${YEAR_END}
        `,
    ])

    const avas = new Map<string, string[]>(avaRows.map((row) => [row.date_key, row.words]))
    const days = buildDays(boardRows.map(toBoard), avas, dedupeDaily(dayRows.map(toPlay)))

    return buildWrapped(ownRows.map(toPlay), days, {
        challengesAnswered: answered,
        featuredDates: featuredDatesOf(staticData),
        playerId,
        isWord: (word) => dictionaryManager.tryWord(word),
        isDirty: (word) => dirtyWords.has(word),
    })
}
