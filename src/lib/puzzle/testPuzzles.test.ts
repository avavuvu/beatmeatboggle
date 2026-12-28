import { describe, expect, it } from "vitest"
import { findPath, getUsedTiles } from "../board/grid"
import { getPercent, MINIMUM_WORD_LENGTH, type Puzzle } from "./puzzle"
import testPuzzles from "./testPuzzles.json"

const puzzles: ReadonlyArray<Puzzle> = testPuzzles

describe("test puzzles", () => {
    it("has seventeen different boards", () => {
        expect(new Set(puzzles.map((puzzle) => puzzle.id)).size).toBe(17)
    })

    it.each(puzzles)("$keyWord can be completed", (puzzle) => {
        const words = [...puzzle.targets, ...puzzle.bonusWords, ...puzzle.dirtyWords]

        expect(new Set(words).size).toBe(words.length)
        expect(puzzle.targets).toContain(puzzle.keyWord)
        for (const word of words) {
            expect(word.length).toBeGreaterThanOrEqual(MINIMUM_WORD_LENGTH)
            expect(findPath(puzzle.grid, word)).not.toBeNull()
        }

        const tileCount = puzzle.grid.letters.filter((letter) => letter !== null).length
        expect(getUsedTiles(puzzle.grid, puzzle.targets).size).toBe(tileCount)
        for (const word of puzzle.targets) {
            const foundTargets = puzzle.targets.filter((target) => target !== word)
            expect(
                getPercent(puzzle, { foundTargets, foundBonus: puzzle.bonusWords, foundDirty: [] })
            ).toBeLessThan(100)
        }
    })
})
