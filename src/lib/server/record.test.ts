import { describe, expect, it } from "vitest"
import { summariseHistory, type HistoryGame } from "./record"

const game = (
    dateKey: string,
    words: string[],
    avasWords: string[],
    mode: "daily" | "archive" = "daily",
    overrides: Partial<HistoryGame> = {}
): HistoryGame => ({
    dateKey,
    words,
    avasWords,
    fairFight: false,
    seedWord: null,
    mode,
    ...overrides,
})

describe("summariseHistory", () => {
    it("returns empty summary for no games", () => {
        expect(summariseHistory([], "2026-12-23")).toEqual({
            outcomes: {},
            games: 0,
            wins: 0,
            averageScore: null,
            bestScore: null,
            currentStreak: 0,
            longestStreak: 0,
        })
    })

    it("scores wins, losses, ties, average, and best score", () => {
        const result = summariseHistory(
            [
                game("2026-12-21", ["apple", "pear", "plum"], ["cat"]),
                game("2026-12-22", ["cat"], ["cat"]),
                game("2026-12-23", ["dog"], ["apple", "pear"]),
            ],
            "2026-12-23"
        )

        expect(result.games).toBe(3)
        expect(result.wins).toBe(1)
        expect(result.outcomes).toEqual({
            "2026-12-21": "won",
            "2026-12-22": "played",
            "2026-12-23": "played",
        })
        expect(result.bestScore).toBe(17)
        expect(result.averageScore).toBe(7)
        expect(result.currentStreak).toBe(3)
        expect(result.longestStreak).toBe(3)
    })

    it("keeps current streak alive if played yesterday", () => {
        const result = summariseHistory(
            [
                game("2026-12-21", ["apple"], ["cat"]),
                game("2026-12-22", ["apple"], ["cat"]),
            ],
            "2026-12-23"
        )

        expect(result.currentStreak).toBe(2)
        expect(result.longestStreak).toBe(2)
    })

    it("resets current streak when missed yesterday and today", () => {
        const result = summariseHistory(
            [
                game("2026-12-18", ["apple"], ["cat"]),
                game("2026-12-19", ["apple"], ["cat"]),
                game("2026-12-20", ["apple"], ["cat"]),
            ],
            "2026-12-23"
        )

        expect(result.currentStreak).toBe(0)
        expect(result.longestStreak).toBe(3)
    })

    it("counts archive games in record and outcomes without adding to daily streak", () => {
        const result = summariseHistory(
            [
                game("2026-12-21", ["apple", "pear"], ["cat"], "archive"),
                game("2026-12-22", ["apple", "pear"], ["cat"], "archive"),
                game("2026-12-23", ["apple", "pear"], ["cat"], "daily"),
            ],
            "2026-12-23"
        )

        expect(result.games).toBe(3)
        expect(result.wins).toBe(3)
        expect(result.outcomes).toEqual({
            "2026-12-21": "won",
            "2026-12-22": "won",
            "2026-12-23": "won",
        })
        expect(result.currentStreak).toBe(1)
        expect(result.longestStreak).toBe(1)
    })

    it("respects fairFight scoring when comparing against Ava", () => {
        const standard = summariseHistory(
            [
                game("2026-12-23", ["apple", "bird"], ["apple", "cat", "dog"], "daily", {
                    fairFight: false,
                }),
            ],
            "2026-12-23"
        )
        const fair = summariseHistory(
            [
                game("2026-12-23", ["apple", "bird"], ["apple", "cat", "dog"], "daily", {
                    fairFight: true,
                }),
            ],
            "2026-12-23"
        )

        expect(standard.outcomes["2026-12-23"]).toBe("won")
        expect(fair.outcomes["2026-12-23"]).toBe("played")
        expect(fair.wins).toBe(0)
        expect(fair.bestScore).toBe(11)
    })
})
