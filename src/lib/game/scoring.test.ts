import { describe, expect, it } from "vitest"
import { scoreWord, type Match } from "./scoring"

const createMatch = (overrides: Partial<Match> = {}): Match => ({
    opponentWords: null,
    fairFight: false,
    seedWord: null,
    boardDate: "2026-12-01",
    ...overrides,
})

describe("opponent bonuses", () => {
    it("gives the player a point for words the opponent missed", () => {
        const weighted = createMatch({ opponentWords: ["cats"] })
        expect(scoreWord({ word: "cats", match: weighted }).breakdown).toEqual([{ points: 4, reason: "length" }])
        expect(scoreWord({ word: "acts", match: weighted }).breakdown).toEqual([
            { points: 4, reason: "length" },
            { points: 1, reason: "opponent bonus" },
        ])
        expect(scoreWord({ word: "acts", match: { ...weighted, fairFight: true } }).breakdown[1]?.reason).toBe("unique")
        expect(scoreWord({ word: "acts", match: createMatch() }).breakdown).toHaveLength(1)
    })
})
