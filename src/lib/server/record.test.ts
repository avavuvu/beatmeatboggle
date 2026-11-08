import { describe, expect, it } from "vitest"
import { tallyRecord } from "./record"

const game = {
    dateKey: "2026-10-01",
    fairFight: false,
    avasWords: ["team"],
    seedWord: null,
}

describe("tallyRecord", () => {
    it("counts games where the player outscored Ava", () => {
        expect(
            tallyRecord([
                { ...game, words: ["team", "steam"] },
                { ...game, words: [] },
                { ...game, words: ["team"] },
            ])
        ).toEqual({ wins: 1, attempts: 3 })
    })
})
