import { describe, expect, it } from "vitest"
import { getHintBlank, getHintGrid, getLengthGroups, type Puzzle } from "./puzzle"

const puzzle: Puzzle = {
    id: "test",
    grid: { size: 2, letters: ["a", "b", "c", "d"] },
    keyWord: null,
    targets: ["pats", "past", "pasta", "tsar", "quit"],
    bonusWords: [],
    dirtyWords: [],
    ranks: [{ name: "first", points: 0 }],
}

describe("hint grid", () => {
    it("groups targets by first letter and length with the found words", () => {
        const grid = getHintGrid(puzzle, {
            foundTargets: ["tsar", "past"],
            foundBonus: ["pall", "taps"],
            foundDirty: [],
        })

        expect(grid.lengths).toEqual([4, 5])
        expect(grid.rows.map((row) => row.letter)).toEqual(["p", "q", "t"])
        expect(grid.rows[0].cells).toEqual([
            { length: 4, total: 2, found: ["past"], bonus: ["pall"], dirty: [] },
            { length: 5, total: 1, found: [], bonus: [], dirty: [] },
        ])
        expect(grid.rows[2].cells[0]).toEqual({
            length: 4,
            total: 1,
            found: ["tsar"],
            bonus: ["taps"],
            dirty: [],
        })
    })

    it("adds lengths that only have bonus words to the word list", () => {
        const groups = getLengthGroups(puzzle, {
            foundTargets: [],
            foundBonus: ["pastas"],
            foundDirty: [],
        })

        expect(groups.map((group) => group.length)).toEqual([4, 5, 6])
        expect(groups[2]).toEqual({ length: 6, found: [], total: 0, bonus: ["pastas"], dirty: [] })
    })

    it("writes blanks with the first tile", () => {
        expect(getHintBlank("a", 4)).toBe("a___")
        expect(getHintBlank("q", 4)).toBe("qu__")
    })
})
