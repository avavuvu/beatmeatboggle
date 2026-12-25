import { EMPTY_TRACE, getTraceWord, reduceTrace, type Trace, type TraceAction } from "$lib/board/trace"
import { getWordKind, getWordPoints, MINIMUM_WORD_LENGTH, type Puzzle } from "./puzzle"

export type Feedback =
    | { type: "target", word: string, points: number }
    | { type: "bonus", word: string }
    | { type: "dirty", word: string }
    | { type: "repeat", word: string }
    | { type: "short", word: string }
    | { type: "unknown", word: string }

export type Progress = {
    readonly foundTargets: ReadonlyArray<string>
    readonly foundBonus: ReadonlyArray<string>
    readonly foundDirty: ReadonlyArray<string>
}

export type PuzzleState = Progress & {
    readonly trace: Trace
    readonly turns: number
    readonly feedback: Feedback | null
    readonly feedbackCount: number
}

export type PuzzleAction =
    | TraceAction
    | { type: "submit" }
    | { type: "rotate", turns: number }
    | { type: "restore", progress: Progress }

export const EMPTY_PROGRESS: Progress = { foundTargets: [], foundBonus: [], foundDirty: [] }

export const createInitialState = (): PuzzleState => ({
    ...EMPTY_PROGRESS,
    trace: EMPTY_TRACE,
    turns: 0,
    feedback: null,
    feedbackCount: 0,
})

export const hasProgress = (progress: Progress) =>
    progress.foundTargets.length + progress.foundBonus.length + progress.foundDirty.length > 0

export const isPuzzleComplete = (puzzle: Puzzle, progress: Progress) =>
    progress.foundTargets.length === puzzle.targets.length

const hasFound = (progress: Progress, word: string) =>
    progress.foundTargets.includes(word) ||
    progress.foundBonus.includes(word) ||
    progress.foundDirty.includes(word)

const giveFeedback = (state: PuzzleState, feedback: Feedback): PuzzleState => ({
    ...state,
    trace: EMPTY_TRACE,
    feedback,
    feedbackCount: state.feedbackCount + 1,
})

const submitWord = (puzzle: Puzzle, state: PuzzleState): PuzzleState => {
    const word = getTraceWord(puzzle.grid, state.trace)

    if (word.length === 0) {
        return state
    }
    if (word.length < MINIMUM_WORD_LENGTH) {
        return giveFeedback(state, { type: "short", word })
    }
    if (hasFound(state, word)) {
        return giveFeedback(state, { type: "repeat", word })
    }

    switch (getWordKind(puzzle, word)) {
        case "target": {
            return giveFeedback(
                { ...state, foundTargets: [...state.foundTargets, word] },
                { type: "target", word, points: getWordPoints(puzzle, word) }
            )
        }
        case "bonus":
            return giveFeedback(
                { ...state, foundBonus: [...state.foundBonus, word] },
                { type: "bonus", word }
            )
        case "dirty":
            return giveFeedback(
                { ...state, foundDirty: [...state.foundDirty, word] },
                { type: "dirty", word }
            )
        case null:
            return giveFeedback(state, { type: "unknown", word })
    }
}

const filterKnown = (words: ReadonlyArray<string>, list: ReadonlyArray<string>) =>
    [...new Set(words)].filter((word) => list.includes(word))

const restoreProgress = (puzzle: Puzzle, state: PuzzleState, progress: Progress): PuzzleState => ({
    ...state,
    foundTargets: filterKnown(progress.foundTargets, puzzle.targets),
    foundBonus: filterKnown(progress.foundBonus, puzzle.bonusWords),
    foundDirty: filterKnown(progress.foundDirty, puzzle.dirtyWords),
})

export const reducePuzzle = (puzzle: Puzzle, state: PuzzleState, action: PuzzleAction): PuzzleState => {
    switch (action.type) {
        case "tile":
        case "letter":
        case "backspace":
            return { ...state, trace: reduceTrace(puzzle.grid, state.trace, action) }
        case "submit":
            return submitWord(puzzle, state)
        case "rotate":
            return { ...state, turns: state.turns + action.turns }
        case "restore":
            return restoreProgress(puzzle, state, action.progress)
    }
}
