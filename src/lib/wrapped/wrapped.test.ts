import { describe, expect, it } from "vitest"
import { buildDays, dedupeDaily, percentileIn } from "./days"
import { buildWrapped, findStreaks, pickDifferent } from "./player"
import { buildAvaWrapped, buildCommunity } from "./community"
import { buildPlaces } from "./places"
import { playerProfile } from "./scroll"
import type { WrappedBoard, WrappedPlay } from "./types"

const board = (dateKey: string, totalWords: string[]): WrappedBoard => ({
    dateKey,
    size: 4,
    letters: [..."steaxxxmxxxxxxxx"],
    totalWords,
    seedWord: null,
})

const play = (
    playerId: string | null,
    dateKey: string,
    words: string[],
    overrides: Partial<WrappedPlay> = {}
): WrappedPlay => ({
    playerId,
    dateKey,
    words,
    fairFight: false,
    hardMode: false,
    mode: "daily",
    country: null,
    city: null,
    createdAt: Date.UTC(2026, 9, 1, 8),
    challengedBy: null,
    ...overrides,
})

describe("percentileIn", () => {
    it("counts ties as half", () => {
        expect(percentileIn([10, 20, 20, 30], 20)).toBe(50)
        expect(percentileIn([10, 20, 30], 5)).toBe(0)
        expect(percentileIn([10, 20, 30], 40)).toBe(100)
    })
})

describe("findStreaks", () => {
    it("finds the longest run and whether it reaches the last day", () => {
        expect(
            findStreaks(
                ["2026-10-01", "2026-10-02", "2026-10-03", "2026-10-05", "2026-10-06"],
                "2026-10-07"
            )
        ).toEqual({
            longest: { days: 3, from: "2026-10-01", to: "2026-10-03" },
            current: 2,
        })
        expect(findStreaks(["2026-10-01"], "2026-10-05").current).toBe(0)
    })
})

describe("dedupeDaily", () => {
    it("keeps the first daily play per player per day", () => {
        const rows = [
            play("a", "2026-10-01", ["tea"]),
            play("a", "2026-10-01", ["team"]),
            play(null, "2026-10-01", ["tea"]),
            play(null, "2026-10-01", ["tea"]),
            play("a", "2026-10-01", ["tea"], { mode: "archive" }),
        ]
        expect(dedupeDaily(rows)).toEqual([rows[0], rows[2], rows[3]])
    })
})

describe("buildWrapped", () => {
    const boards = [
        board("2026-10-01", ["team", "steam", "tea", "meat"]),
        board("2026-10-02", ["team", "tame", "mate"]),
    ]
    const avas = new Map([
        ["2026-10-01", ["tea"]],
        ["2026-10-02", ["team", "tame", "mate"]],
    ])
    const mine = [
        play("me", "2026-10-01", ["team", "steam"]),
        play("me", "2026-10-02", ["team"]),
        play("me", "2026-10-02", ["team", "tame", "mate"]),
    ]
    const others = [
        play("x", "2026-10-01", ["tea"]),
        play("y", "2026-10-02", ["team", "tame"]),
    ]
    const days = buildDays(boards, avas, dedupeDaily([...mine, ...others]))

    it("scores the first daily play of each day against Ava and the field", () => {
        const wrapped = buildWrapped(mine, days, {
            challengesAnswered: 2,
            featuredDates: new Set(["2026-10-02"]),
        })!

        expect(wrapped.games).toBe(2)
        expect(wrapped.versusAva).toMatchObject({ wins: 1, losses: 1, ties: 0 })
        expect(wrapped.highestScore.dateKey).toBe("2026-10-01")
        expect(wrapped.bestGame.dateKey).toBe("2026-10-01")
        expect(wrapped.bestGame.rareWords).toEqual(["steam", "team"])
        expect(wrapped.bestGame.avaScore).toBeTypeOf("number")
        expect(wrapped.bestGame.averageScore).toBeTypeOf("number")
        expect(wrapped.worstGame.dateKey).toBe("2026-10-02")
        expect(wrapped.featuredScores?.["2026-10-02"]?.score).toBeTypeOf("number")
        expect(wrapped.longestWord).toMatchObject({
            word: "steam",
            dateKey: "2026-10-01",
            path: [0, 1, 2, 3, 7],
        })
        expect(wrapped.longestWord?.averageScore).toBeTypeOf("number")
        expect(wrapped.topWords[0]).toEqual({ word: "team", count: 2 })
        expect(wrapped.longestStreak.days).toBe(2)
        expect(wrapped.hourHistogram[8]).toBe(2)
        expect(wrapped.hoursAreLocal).toBe(false)
        expect(wrapped.challengesAnswered).toBe(2)
    })

    it("buckets games in the player's IANA timezone with DST", () => {
        const dstBoards = [
            board("2026-08-01", ["tea"]),
            board("2026-12-01", ["tea"]),
        ]
        const dstPlays = [
            play("me", "2026-08-01", ["tea"], { createdAt: Date.UTC(2026, 7, 1, 0) }),
            play("me", "2026-12-01", ["tea"], { createdAt: Date.UTC(2026, 11, 1, 0) }),
        ]
        const dstDays = buildDays(dstBoards, new Map(), dstPlays)
        const wrapped = buildWrapped(dstPlays, dstDays, { timezone: "Australia/Melbourne" })!

        expect(wrapped.hoursAreLocal).toBe(true)
        expect(wrapped.hourHistogram[10]).toBe(1)
        expect(wrapped.hourHistogram[11]).toBe(1)
    })

    it("returns null with no games", () => {
        expect(buildWrapped([], days)).toBeNull()
    })
})

describe("pickDifferent", () => {
    it("prefers words the player misses that the field usually finds", () => {
        const avaFound = new Map([
            ["era", { days: 10, found: 1, fieldRate: 1 }],
            ["tan", { days: 4, found: 0, fieldRate: 3.2 }],
        ])

        expect(pickDifferent(avaFound, "ava")).toEqual({
            word: "tan",
            days: 4,
            found: 0,
            averagePercentage: 80,
        })
    })

    it("prefers words the player finds that the field usually misses", () => {
        const avaMissed = new Map([
            ["tan", { days: 5, found: 5, fieldRate: 4.5 }],
            ["alit", { days: 3, found: 3, fieldRate: 0.3 }],
            ["once", { days: 3, found: 1, fieldRate: 0 }],
        ])

        expect(pickDifferent(avaMissed, "player")?.word).toBe("alit")
    })
})

describe("buildAvaWrapped", () => {
    it("ranks Ava's days by the share of players who beat her", () => {
        const players = (dateKey: string, words: string[], count: number) =>
            Array.from({ length: count }, (_, index) =>
                play(`${dateKey}${index}`, dateKey, words)
            )

        const days = buildDays(
            [board("2026-10-01", ["tea", "team"]), board("2026-10-02", ["tea", "team"])],
            new Map([
                ["2026-10-01", ["team"]],
                ["2026-10-02", ["tea"]],
            ]),
            [
                ...players("2026-10-01", ["tea"], 60),
                ...players("2026-10-02", ["team"], 60),
            ]
        )

        const ava = buildAvaWrapped(days)!

        expect(ava.bestDay?.dateKey).toBe("2026-10-01")
        expect(ava.bestDay?.beatPercentage).toBe(0)
        expect(ava.worstDay?.dateKey).toBe("2026-10-02")
        expect(ava.worstDay?.beatPercentage).toBe(100)
        expect(ava.timesBeaten).toBe(60)
        expect(ava.versusAva).toBeNull()
    })
})

describe("buildCommunity", () => {
    it("counts games per day and first-seen players", () => {
        const daily = [
            play("a", "2026-08-01", ["tea"]),
            play("b", "2026-08-01", ["tea"]),
            play("a", "2026-08-02", ["tea"]),
        ]
        const days = buildDays(
            [board("2026-08-01", ["tea"]), board("2026-08-02", ["tea"])],
            new Map(),
            daily
        )

        const places = buildPlaces(daily, days, () => null)
        expect(buildCommunity(daily, days, () => 0, places).growth).toEqual([
            { dateKey: "2026-08-01", games: 2, newPlayers: 2 },
            { dateKey: "2026-08-02", games: 1, newPlayers: 0 },
        ])
    })

    it("tracks top common words and longest words played", () => {
        const daily = Array.from({ length: 50 }, (_, index) =>
            play(`p${index}`, "2026-08-01", index === 0 ? ["tea", "steam"] : ["tea"])
        )
        const days = buildDays(
            [board("2026-08-01", ["tea", "steam"])],
            new Map([["2026-08-01", ["tea"]]]),
            daily
        )
        const places = buildPlaces(daily, days, () => null)
        const community = buildCommunity(daily, days, () => 0, places)

        expect(community.topCommonWords).toEqual([
            { word: "tea", count: 50, days: 1 },
            { word: "steam", count: 1, days: 1 },
        ])
        expect(community.longestWordEver).toMatchObject({
            word: "steam",
            dateKey: "2026-08-01",
            count: 1,
        })
        expect(community.topLongestWords?.map(({ word }) => word)).toEqual(["steam", "tea"])
    })
})

describe("buildPlaces", () => {
    it("tallies countries and cities, and centres a country on its cities", () => {
        const where = (country: string, city: string | null) => ({ country, city })
        const daily = [
            play("a", "2026-08-01", ["tea", "eat"], where("Australia", "Melbourne")),
            play("b", "2026-08-01", ["tea"], where("Australia", "Sydney")),
            play("c", "2026-08-01", [], where("Australia", null)),
            play("d", "2026-08-01", ["tea"], where("Canada", "Atlantis")),
        ]
        const days = buildDays([board("2026-08-01", ["tea", "eat"])], new Map(), daily)
        const at: Record<string, [number, number]> = { Melbourne: [-37.8, 145], Sydney: [-33.9, 151.2] }

        const { countries, cities } = buildPlaces(daily, days, (city) => at[city] ?? null)

        expect(countries.map(({ country, games, players }) => [country, games, players])).toEqual([
            ["Australia", 3, 3],
            ["Canada", 1, 1],
        ])
        expect(cities.find((place) => place.city === "Melbourne")?.averagePercentile).toBe(87.5)
        expect(cities.find((place) => place.city === "Atlantis")?.at).toBeNull()
        expect(countries[0].at?.[0]).toBeCloseTo(-35.9, 0)
        expect(countries[1].at).toBeNull()
    })
})

describe("playerProfile", () => {
    const hoursAt = (entries: Array<[number, number]>) => {
        const hours = Array<number>(24).fill(0)
        for (const [hour, count] of entries) hours[hour] = count
        return hours
    }

    it("picks the profile whose local-hour window has the most games", () => {
        expect(playerProfile(hoursAt([[7, 10]]))?.label).toBe("An Early bird")
        expect(playerProfile(hoursAt([[11, 5], [14, 5]]))?.label).toBe("A Work bludger")
        expect(playerProfile(hoursAt([[18, 8]]))?.label).toBe("An Afternoon enjoyer")
        expect(playerProfile(hoursAt([[22, 6]]))?.label).toBe("A phone-before-bed-er")
        expect(playerProfile(hoursAt([[2, 4]]))?.label).toBe("A Night owl")
        expect(playerProfile(hoursAt([]))).toBeNull()
    })
})
