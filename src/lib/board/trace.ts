import {
    areAdjacent,
    findTilePath,
    getNeighbours,
    getPathLetters,
    getPathWord,
    getTileIndices,
    isGap,
    type Grid,
} from "./grid"

export type Trace = {
    readonly path: ReadonlyArray<number>
    readonly isAwaitingU: boolean
}

export type TraceAction =
    | { type: "tile", index: number }
    | { type: "letter", letter: string }
    | { type: "backspace" }

export const EMPTY_TRACE: Trace = { path: [], isAwaitingU: false }

export const getTraceWord = (grid: Grid, trace: Trace) => getPathWord(grid, trace.path)

const tapTile = (grid: Grid, trace: Trace, index: number): Trace => {
    const last = trace.path.at(-1)

    if (index === last) {
        return { path: trace.path.slice(0, -1), isAwaitingU: false }
    }
    if (trace.path.includes(index) || isGap(grid, index)) {
        return trace
    }
    if (last !== undefined && !areAdjacent(grid, last, index)) {
        return trace
    }

    return { path: [...trace.path, index], isAwaitingU: false }
}

const typeLetter = (grid: Grid, trace: Trace, letter: string): Trace => {
    if (letter === "u" && trace.isAwaitingU) {
        return { ...trace, isAwaitingU: false }
    }

    const last = trace.path.at(-1)
    const searchArea =
        last === undefined
            ? getTileIndices(grid)
            : getNeighbours(grid, last).filter((index) => !trace.path.includes(index))
    const next = searchArea.find((index) => grid.letters[index] === letter)

    if (next !== undefined) {
        return { path: [...trace.path, next], isAwaitingU: letter === "q" }
    }

    const rerouted = findTilePath(grid, [...getPathLetters(grid, trace.path), letter])
    if (!rerouted) {
        return { ...trace, isAwaitingU: false }
    }

    return { path: rerouted, isAwaitingU: letter === "q" }
}

export const reduceTrace = (grid: Grid, trace: Trace, action: TraceAction): Trace => {
    switch (action.type) {
        case "tile":
            return tapTile(grid, trace, action.index)
        case "letter":
            return typeLetter(grid, trace, action.letter)
        case "backspace":
            return { path: trace.path.slice(0, -1), isAwaitingU: false }
    }
}
