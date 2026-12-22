import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { neon } from "@neondatabase/serverless"
import { drizzle } from "drizzle-orm/neon-http"
import { sql as drizzleSql } from "drizzle-orm"
import { wrapped } from "../../db/schema"
import { dirtyWords } from "../../src/lib/dictionary/dirtyWords"
import { loadDirtyWordsFromDisk } from "../../src/lib/server/dictionary"
import { featuredDatesOf, toBoard, toPlay, YEAR_END, YEAR_START } from "../../src/lib/server/wrapped/build"
import { buildDays, dedupeDaily, MIN_GAMES, PLAYER_IDS_SINCE } from "../../src/lib/wrapped/days"
import { buildWrapped } from "../../src/lib/wrapped/player"
import { buildAvaWrapped, buildCommunity } from "../../src/lib/wrapped/community"
import { buildPlaces, packCities } from "../../src/lib/wrapped/places"
import {
    WRAPPED_YEAR,
    type StaticWrapped,
    type Wrapped,
    type WrappedDay,
    type WrappedPlay,
} from "../../src/lib/wrapped/types"
import { loadGeocoder } from "./geonames"

const STATIC_DATA_PATH = resolve("src/lib/wrapped/static.json")
const CITIES_DATA_PATH = resolve("static/wrapped/cities.json")
const MS_PER_DAY = 24 * 60 * 60 * 1000
const UPSERT_BATCH = 500

const url = process.env.WRAPPED_DATABASE_URL
if (!url) throw new Error("WRAPPED_DATABASE_URL is not set")

const shouldWrite = process.argv.includes("--write")
const recentFlag = process.argv.indexOf("--recent-days")
const recentDays = recentFlag === -1 ? null : Number(process.argv[recentFlag + 1])
const sql = neon(url)

await loadDirtyWordsFromDisk()

const boards = (
    await sql`select date_key, size, letters, total_words, seed_word from boards where date_key >= ${YEAR_START} and date_key < ${YEAR_END}`
).map(toBoard)

const avas = new Map<string, string[]>(
    (await sql`select date_key, words from avas_words where date_key >= ${YEAR_START} and date_key < ${YEAR_END}`).map(
        (row) => [row.date_key, row.words]
    )
)

const loadMonth = async (month: number): Promise<WrappedPlay[]> => {
    const start = `${WRAPPED_YEAR}-${String(month).padStart(2, "0")}-01`
    const end = month === 12 ? YEAR_END : `${WRAPPED_YEAR}-${String(month + 1).padStart(2, "0")}-01`
    const rows = await sql`
        select player_id, date_key, words, fair_fight, hard_mode, mode, country, city, challenged_by,
            (extract(epoch from created_at) * 1000)::float8 as created_ms
        from player_words
        where date_key >= ${start} and date_key < ${end}
        order by created_at, id
    `
    return rows.map(toPlay)
}

const requireField = <T>(value: T | null | undefined, name: string): T => {
    if (value == null) throw new Error(`Missing required static wrapped field: ${name}`)
    return value
}

const stripAvaWords = <T extends { avaWords: string[] }>({ avaWords: _, ...rest }: T) => rest

const buildStaticFiles = async () => {
    const { loadWords, zipfOf } = await import("../lib/words")
    await loadWords()

    const plays: WrappedPlay[] = []
    for (let month = 1; month <= 12; month++) plays.push(...(await loadMonth(month)))

    const daily = dedupeDaily(plays)
    const days = buildDays(boards, avas, daily)
    console.log(`${boards.length} boards, ${plays.length} rows, ${daily.length} daily games`)

    const geo = loadGeocoder()
    const places = buildPlaces(daily, days, geo.locate)
    const community = buildCommunity(daily, days, zipfOf, places)
    const ava = requireField(buildAvaWrapped(days), "ava")

    const staticData: StaticWrapped = {
        community: {
            ...community,
            bestCountry: requireField(community.bestCountry, "community.bestCountry"),
            bestCity: requireField(community.bestCity, "community.bestCity"),
            mostFoundWord: requireField(community.mostFoundWord, "community.mostFoundWord"),
            longestWordEver: requireField(community.longestWordEver, "community.longestWordEver"),
            bestBoard: requireField(community.bestBoard, "community.bestBoard"),
            toughestBoard: requireField(community.toughestBoard, "community.toughestBoard"),
        },
        ava: {
            beatPercentage: ava.beatPercentage,
            timesBeaten: ava.timesBeaten,
            bestDay: stripAvaWords(requireField(ava.bestDay, "ava.bestDay")),
            worstDay: stripAvaWords(requireField(ava.worstDay, "ava.worstDay")),
        },
        countries: places.countries,
    }

    const staticJson = JSON.stringify(staticData)
    const citiesJson = JSON.stringify(packCities(places.cities))
    console.log(
        `static ${(staticJson.length / 1024).toFixed(1)} KB, cities ${(citiesJson.length / 1024).toFixed(1)} KB`
    )

    if (!shouldWrite) {
        const { growth, ...summary } = staticData.community
        console.log("community", JSON.stringify({ ...summary, growthDays: growth.length }, null, 2))
        console.log("ava", JSON.stringify(staticData.ava, null, 2))
        console.log("dry run, pass --write to write the files")
        return
    }

    mkdirSync(dirname(CITIES_DATA_PATH), { recursive: true })
    writeFileSync(STATIC_DATA_PATH, staticJson)
    writeFileSync(CITIES_DATA_PATH, citiesJson)
    console.log("wrote static.json and cities.json")
}

const buildPlayers = async () => {
    const { isWord, loadWords, zipfOf } = await import("../lib/words")
    await loadWords()

    const staticData: StaticWrapped = JSON.parse(readFileSync(STATIC_DATA_PATH, "utf8"))
    const featuredDates = featuredDatesOf(staticData)
    const geo = loadGeocoder()

    const only =
        recentDays === null
            ? null
            : new Set<string>(
                  (
                      await sql`
                          select distinct player_id from player_words
                          where created_at >= ${new Date(Date.now() - recentDays * MS_PER_DAY).toISOString()}
                              and player_id is not null
                      `
                  ).map((row) => row.player_id)
              )

    const days = new Map<string, WrappedDay>()
    const byPlayer = new Map<string, WrappedPlay[]>()
    const challengesAnswered = new Map<string, number>()
    let rowCount = 0

    for (let month = 1; month <= 12; month++) {
        const plays = await loadMonth(month)
        rowCount += plays.length

        const prefix = `${WRAPPED_YEAR}-${String(month).padStart(2, "0")}-`
        const monthBoards = boards.filter((board) => board.dateKey.startsWith(prefix))
        for (const [dateKey, day] of buildDays(monthBoards, avas, dedupeDaily(plays))) days.set(dateKey, day)

        for (const play of plays) {
            if (play.challengedBy && play.mode === "challenge")
                challengesAnswered.set(play.challengedBy, (challengesAnswered.get(play.challengedBy) ?? 0) + 1)
            if (!play.playerId || play.dateKey < PLAYER_IDS_SINCE) continue
            if (only && !only.has(play.playerId)) continue
            const list = byPlayer.get(play.playerId) ?? []
            list.push(play)
            byPlayer.set(play.playerId, list)
        }
    }

    console.log(`${boards.length} boards, ${rowCount} rows, ${byPlayer.size} players to build`)

    const timezoneOf = (list: WrappedPlay[]) => {
        for (let index = list.length - 1; index >= 0; index--) {
            const { city, country } = list[index]
            if (!city || !country) continue
            const tz = geo.timezone(city, country)
            if (tz) return tz
        }
        return null
    }

    const rows: Array<{ year: number; subject: string; data: Wrapped }> = []
    const isDirty = (word: string) => dirtyWords.has(word)

    for (const [playerId, list] of byPlayer) {
        const result = buildWrapped(list, days, {
            challengesAnswered: challengesAnswered.get(playerId) ?? 0,
            featuredDates,
            timezone: timezoneOf(list),
            playerId,
            zipfOf,
            isWord,
            isDirty,
        })
        if (result && result.games >= MIN_GAMES) {
            rows.push({ year: WRAPPED_YEAR, subject: playerId, data: result })
        }
    }

    const sizes = rows.map((row) => JSON.stringify(row.data).length).sort((a, b) => a - b)
    const totalBytes = sizes.reduce((total, size) => total + size, 0)
    console.log(
        `${rows.length} players; json median ${sizes[sizes.length >> 1]} B, max ${sizes.at(-1)} B, total ${(totalBytes / 1e6).toFixed(1)} MB`
    )

    if (!shouldWrite) {
        console.log("dry run, pass --write to upsert player rows")
        return
    }

    const db = drizzle({ client: sql })
    for (let index = 0; index < rows.length; index += UPSERT_BATCH) {
        await db
            .insert(wrapped)
            .values(rows.slice(index, index + UPSERT_BATCH))
            .onConflictDoUpdate({
                target: [wrapped.year, wrapped.subject],
                set: { data: drizzleSql`excluded.data`, updatedAt: drizzleSql`now()` },
                setWhere: drizzleSql`${wrapped.data} is distinct from excluded.data`,
            })
    }
    console.log(`upserted ${rows.length} player rows, unchanged rows skipped`)
}

if (process.argv.includes("--static")) await buildStaticFiles()
else await buildPlayers()
