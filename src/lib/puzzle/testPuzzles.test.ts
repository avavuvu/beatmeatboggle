import { describe, expect, it } from "vitest"
import { findPath } from "../board/grid"
import { getMaximumScore, getRankIndex, MINIMUM_WORD_LENGTH, type Puzzle } from "./puzzle"
import testPuzzles from "./testPuzzles.json"

const puzzles: ReadonlyArray<Puzzle> = testPuzzles

describe("test puzzles", () => {
    it("has twelve different boards", () => {
        expect(new Set(puzzles.map((puzzle) => puzzle.id)).size).toBe(12)
    })

    it.each(puzzles)("$keyWord can be completed", (puzzle) => {
        const words = [...puzzle.targets, ...puzzle.bonusWords, ...puzzle.dirtyWords]

        expect(new Set(words).size).toBe(words.length)
        expect(puzzle.targets).toContain(puzzle.keyWord)
        for (const word of words) {
            expect(word.length).toBeGreaterThanOrEqual(MINIMUM_WORD_LENGTH)
            expect(findPath(puzzle.grid, word)).not.toBeNull()
        }

        const maximum = getMaximumScore(puzzle)
        expect(getRankIndex(puzzle, maximum)).toBe(puzzle.ranks.length - 1)
        expect(getRankIndex(puzzle, maximum - 1)).toBe(puzzle.ranks.length - 2)
    })
})
