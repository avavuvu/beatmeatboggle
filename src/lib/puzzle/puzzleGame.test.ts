import { describe, expect, it } from "vitest"
import { findPath } from "$lib/board/grid"
import type { Puzzle } from "./puzzle"
import {
    createInitialState,
    isPuzzleComplete,
    reducePuzzle,
    type PuzzleAction,
    type PuzzleState,
} from "./puzzleGame"

const puzzle: Puzzle = {
    id: "test",
    grid: {
        size: 3,
        letters: ["p", "a", "r", "t", "s", "e", null, "l", "o"],
    },
    keyWord: null,
    targets: ["pats", "tsar"],
    bonusWords: ["spar"],
    dirtyWords: ["arse"],
    ranks: [
        { name: "first", points: 0 },
        { name: "last", points: 8 },
    ],
}

const play = (state: PuzzleState, actions: ReadonlyArray<PuzzleAction>) =>
    actions.reduce((current, action) => reducePuzzle(puzzle, current, action), state)

const traceWord = (word: string): Array<PuzzleAction> => [
    ...(findPath(puzzle.grid, word) ?? []).map((index): PuzzleAction => ({ type: "tile", index })),
    { type: "submit" },
]

const initial = createInitialState()

describe("submitting a puzzle word", () => {
    it("sorts words into targets, bonus words and dirty words", () => {
        const state = play(initial, [...traceWord("pats"), ...traceWord("spar"), ...traceWord("arse")])

        expect(state.foundTargets).toEqual(["pats"])
        expect(state.foundBonus).toEqual(["spar"])
        expect(state.foundDirty).toEqual(["arse"])
        expect(state.trace.path).toEqual([])
    })

    it("rejects repeats, short words and unknown words without changing progress", () => {
        const found = play(initial, traceWord("pats"))
        const repeat = play(found, traceWord("pats"))
        const short = play(found, traceWord("pas"))
        const unknown = play(found, traceWord("pase"))

        expect(repeat.feedback?.type).toBe("repeat")
        expect(short.feedback?.type).toBe("short")
        expect(unknown.feedback?.type).toBe("unknown")
        for (const state of [repeat, short, unknown]) {
            expect(state.foundTargets).toEqual(["pats"])
        }
    })

    it("completes once every target is found", () => {
        const state = play(initial, [...traceWord("pats"), ...traceWord("spar"), ...traceWord("tsar")])
        expect(isPuzzleComplete(puzzle, play(initial, traceWord("pats")))).toBe(false)
        expect(isPuzzleComplete(puzzle, state)).toBe(true)
    })
})

describe("restoring puzzle progress", () => {
    it("keeps only words that belong to the puzzle", () => {
        const state = reducePuzzle(puzzle, createInitialState(), {
            type: "restore",
            progress: { foundTargets: ["pats", "pats", "nope"], foundBonus: ["tsar"], foundDirty: [] },
        })

        expect(state.foundTargets).toEqual(["pats"])
        expect(state.foundBonus).toEqual([])
    })
})
