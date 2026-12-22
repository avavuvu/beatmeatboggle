import { describe, expect, it } from "vitest"
import type { Grid } from "./grid"
import { EMPTY_TRACE, getTraceWord, reduceTrace, type Trace, type TraceAction } from "./trace"

const BOARD: Grid = { size: 3, letters: ["c", "a", "t", "s", "e", "r", "q", "n", "o"] }

const applyActions = (grid: Grid, actions: ReadonlyArray<TraceAction>, start: Trace = EMPTY_TRACE) =>
    actions.reduce((trace, action) => reduceTrace(grid, trace, action), start)

const tapTiles = (grid: Grid, indices: ReadonlyArray<number>, start: Trace = EMPTY_TRACE) =>
    applyActions(grid, indices.map((index) => ({ type: "tile", index })), start)

const typeText = (grid: Grid, text: string, start: Trace = EMPTY_TRACE) =>
    applyActions(grid, Array.from(text, (letter) => ({ type: "letter", letter })), start)

describe("tracing with taps", () => {
    it("only adds tiles next to the last one", () => {
        expect(getTraceWord(BOARD, tapTiles(BOARD, [0, 1, 8, 2]))).toBe("cat")
    })

    it("ignores tiles already in the trace and removes the last tile when it is tapped again", () => {
        const trace = tapTiles(BOARD, [0, 1, 0])
        expect(trace.path).toEqual([0, 1])
        expect(tapTiles(BOARD, [1], trace).path).toEqual([0])
    })

    it("removes the last tile on backspace", () => {
        const trace = applyActions(BOARD, [{ type: "backspace" }], tapTiles(BOARD, [0, 1, 2]))
        expect(trace.path).toEqual([0, 1])
    })
})

describe("tracing by typing", () => {
    it("picks the first matching neighbour in neighbour order", () => {
        const tieBoard: Grid = { size: 3, letters: ["t", "a", "x", "a", "x", "x", "x", "x", "x"] }
        expect(typeText(tieBoard, "ta").path).toEqual([0, 3])
    })

    it("re-routes the whole trace when the next letter is not next to the last tile", () => {
        const board: Grid = { size: 3, letters: ["a", "x", "x", "x", "x", "x", "x", "a", "t"] }
        expect(typeText(board, "at").path).toEqual([7, 8])
    })

    it("ignores letters that cannot continue the word anywhere", () => {
        expect(getTraceWord(BOARD, typeText(BOARD, "caz"))).toBe("ca")
    })

    it("swallows the u typed after a q, but only straight after it", () => {
        expect(getTraceWord(BOARD, typeText(BOARD, "quern"))).toBe("quern")
        expect(typeText(BOARD, "qu").isAwaitingU).toBe(false)
        expect(typeText(BOARD, "q", tapTiles(BOARD, [4])).isAwaitingU).toBe(true)
        expect(tapTiles(BOARD, [4], typeText(BOARD, "q")).isAwaitingU).toBe(false)
    })

    it("does not swallow u after deselecting a typed q tile", () => {
        const board: Grid = { size: 2, letters: ["u", "q", "x", "x"] }
        const afterDeselect = tapTiles(board, [1], typeText(board, "q"))
        expect(afterDeselect).toEqual({ path: [], isAwaitingU: false })
        expect(typeText(board, "u", afterDeselect).path).toEqual([0])
    })
})

describe("boards with gaps", () => {
    it("never adds a gap to the trace, by tap or by typing", () => {
        const holed: Grid = { size: 3, letters: ["c", "a", "t", null, null, "e", "r", "o", "n"] }
        const tapped = tapTiles(holed, [0, 3, 4])
        expect(tapped.path).toEqual([0])
        expect(typeText(holed, "ate", tapped).path).toEqual([0, 1, 2, 5])
    })
})
