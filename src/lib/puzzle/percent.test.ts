import { describe, expect, it } from "vitest"
import { getNextBonusGoal, getPercent, type FoundWords, type Puzzle } from "./puzzle"
import { createInitialState, reconcileProgress, reducePuzzle } from "./puzzleGame"

const puzzle: Puzzle = {
    id: "test",
    grid: { size: 2, letters: ["t", "e", "a", "m"] },
    keyWord: null,
    targets: ["team", "meat"],
    bonusWords: ["mate", "tame", "meta", "atem"],
    dirtyWords: ["amet"],
}

const allFound: FoundWords = { foundTargets: puzzle.targets, foundBonus: [], foundDirty: [] }
const clue = { team: { letters: 0, hasClue: true } }

describe("percent", () => {
    it("reaches 100 only when every target is found", () => {
        expect(getPercent(puzzle, { ...allFound, foundTargets: [] })).toBe(0)
        expect(
            getPercent(puzzle, {
                foundTargets: ["team"],
                foundBonus: puzzle.bonusWords,
                foundDirty: puzzle.dirtyWords,
            })
        ).toBe(50)
        expect(getPercent(puzzle, allFound)).toBe(100)
        expect(getPercent(puzzle, { ...allFound, hints: clue })).toBe(100)
    })

    it("adds the share of bonus words after 100", () => {
        expect(getPercent(puzzle, { ...allFound, foundBonus: ["mate"] })).toBe(125)
        expect(getPercent(puzzle, { ...allFound, foundBonus: ["mate", "tame"] })).toBe(150)
        expect(getPercent(puzzle, { ...allFound, foundBonus: ["mate"], foundDirty: ["amet"] })).toBe(150)
        expect(
            getPercent(puzzle, {
                ...allFound,
                foundBonus: puzzle.bonusWords,
                foundDirty: puzzle.dirtyWords,
            })
        ).toBe(200)
    })

    it("stays below 150 once any hint is used", () => {
        const hinted = { ...allFound, foundBonus: puzzle.bonusWords }
        expect(getPercent(puzzle, { ...hinted, hints: clue })).toBe(149)
        expect(getPercent(puzzle, { ...hinted, hints: { team: { letters: 1, hasClue: false } } })).toBe(149)
    })

    it("names the next bonus goal that can still be reached", () => {
        expect(getNextBonusGoal(puzzle, allFound)).toEqual({ percent: 125, wordsNeeded: 1 })
        expect(getNextBonusGoal(puzzle, { ...allFound, foundBonus: ["mate"] })).toEqual({
            percent: 150,
            wordsNeeded: 1,
        })
        expect(getNextBonusGoal(puzzle, { ...allFound, foundBonus: ["mate"], hints: clue })).toBeNull()
        expect(getNextBonusGoal(puzzle, { ...allFound, foundBonus: puzzle.bonusWords })).toBeNull()
    })

    it("has no bonus round without bonus words", () => {
        const plain = { ...puzzle, bonusWords: [], dirtyWords: [] }
        expect(getPercent(plain, allFound)).toBe(100)
        expect(getNextBonusGoal(plain, allFound)).toBeNull()
    })
})

describe("saved progress", () => {
    it("keeps found words that moved between lists", () => {
        expect(
            reconcileProgress(puzzle, {
                foundTargets: ["team", "mate"],
                foundBonus: ["meat"],
                foundDirty: [],
                hints: {},
            })
        ).toEqual({ foundTargets: ["team", "meat"], foundBonus: ["mate"], foundDirty: [], hints: {} })
    })

    it("keeps accepting bonus words after every target is found", () => {
        const restored = reducePuzzle(puzzle, createInitialState(), {
            type: "restore",
            progress: { foundTargets: puzzle.targets, foundBonus: [], foundDirty: [], hints: {} },
        }).state
        const traced = [3, 2, 0, 1].reduce(
            (state, index) => reducePuzzle(puzzle, state, { type: "tile", index }).state,
            restored
        )
        const { state, effects } = reducePuzzle(puzzle, traced, { type: "submit" })

        expect(getPercent(puzzle, state)).toBe(125)
        expect(effects[0]).toMatchObject({ feedback: { type: "found", word: "mate", percentGained: 25 } })
    })
})
