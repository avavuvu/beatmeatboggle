import { findPath } from "$lib/board/grid"
import type { InputAction } from "$lib/board/keyboard"
import { EMPTY_TRACE, getTraceWord, reduceTrace, type Trace, type TraceAction } from "$lib/board/trace"
import {
    getMaximumExtraLetters,
    getPercent,
    getWordHint,
    getWordKind,
    getWordReasons,
    MINIMUM_WORD_LENGTH,
    type Puzzle,
    type WordHint,
    type WordKind,
    type WordReason,
} from "./puzzle"

export type Feedback =
    | {
          type: "found"
          word: string
          reasons: ReadonlyArray<WordReason>
          percentGained: number
      }
    | { type: "repeat", word: string }
    | { type: "short", word: string }
    | { type: "unknown", word: string }

export type Progress = {
    readonly foundTargets: ReadonlyArray<string>
    readonly foundBonus: ReadonlyArray<string>
    readonly foundDirty: ReadonlyArray<string>
    readonly hints: Readonly<Record<string, WordHint>>
}

export type PuzzleState = Progress & {
    readonly trace: Trace
}

export type PuzzleAction =
    | InputAction
    | { type: "reveal-letter", word: string }
    | { type: "reveal-clue", word: string }
    | { type: "restore", progress: Progress }

export type PuzzleEffect =
    | { type: "feedback", feedback: Feedback }
    | { type: "hide-toast" }
    | { type: "save" }

export type PuzzleStep = {
    readonly state: PuzzleState
    readonly effects: ReadonlyArray<PuzzleEffect>
}

export const EMPTY_PROGRESS: Progress = {
    foundTargets: [],
    foundBonus: [],
    foundDirty: [],
    hints: {},
}

export const createInitialState = (): PuzzleState => ({
    ...EMPTY_PROGRESS,
    trace: EMPTY_TRACE,
})

const createStep = (state: PuzzleState, ...effects: Array<PuzzleEffect>): PuzzleStep => ({
    state,
    effects,
})

export const hasProgress = (progress: Progress) =>
    progress.foundTargets.length +
        progress.foundBonus.length +
        progress.foundDirty.length +
        Object.keys(progress.hints).length >
    0

const hasFound = (progress: Progress, word: string) =>
    progress.foundTargets.includes(word) ||
    progress.foundBonus.includes(word) ||
    progress.foundDirty.includes(word)

const applyTraceAction = (puzzle: Puzzle, state: PuzzleState, action: TraceAction): PuzzleStep =>
    createStep(
        { ...state, trace: reduceTrace(puzzle.grid, state.trace, action) },
        { type: "hide-toast" }
    )

const addFoundWord = (state: PuzzleState, word: string, kind: WordKind): PuzzleState => {
    switch (kind) {
        case "target":
            return { ...state, foundTargets: [...state.foundTargets, word] }
        case "bonus":
            return { ...state, foundBonus: [...state.foundBonus, word] }
        case "dirty":
            return { ...state, foundDirty: [...state.foundDirty, word] }
    }
}

const submitWord = (puzzle: Puzzle, state: PuzzleState): PuzzleStep => {
    const word = getTraceWord(puzzle.grid, state.trace)

    if (word.length === 0) {
        return createStep(state)
    }

    const cleared: PuzzleState = { ...state, trace: EMPTY_TRACE }

    if (word.length < MINIMUM_WORD_LENGTH) {
        return createStep(cleared, { type: "feedback", feedback: { type: "short", word } })
    }
    if (hasFound(state, word)) {
        return createStep(cleared, { type: "feedback", feedback: { type: "repeat", word } })
    }

    const kind = getWordKind(puzzle, word)
    if (kind === null) {
        return createStep(cleared, { type: "feedback", feedback: { type: "unknown", word } })
    }

    const nextState = addFoundWord(cleared, word, kind)
    return createStep(
        nextState,
        {
            type: "feedback",
            feedback: {
                type: "found",
                word,
                reasons: getWordReasons(puzzle, word, kind),
                percentGained: getPercent(puzzle, nextState) - getPercent(puzzle, state),
            },
        },
        { type: "save" }
    )
}

const revealLetter = (puzzle: Puzzle, state: PuzzleState, word: string): PuzzleStep => {
    if (!puzzle.targets.includes(word) || state.foundTargets.includes(word)) {
        return createStep(state)
    }

    const current = getWordHint(state.hints, word)
    const maximum = getMaximumExtraLetters(word)
    if (current.letters >= maximum) {
        return createStep(state)
    }

    const nextLetters = current.letters + 1
    const fullPath = findPath(puzzle.grid, word)
    const trace: Trace = fullPath
        ? { path: fullPath.slice(0, 1 + nextLetters), isAwaitingU: false }
        : state.trace

    return createStep(
        {
            ...state,
            trace,
            hints: {
                ...state.hints,
                [word]: { ...current, letters: nextLetters },
            },
        },
        { type: "hide-toast" },
        { type: "save" }
    )
}

const revealClue = (puzzle: Puzzle, state: PuzzleState, word: string): PuzzleStep => {
    if (!puzzle.targets.includes(word) || state.foundTargets.includes(word)) {
        return createStep(state)
    }
    if (!puzzle.clues?.[word]) {
        return createStep(state)
    }

    const current = getWordHint(state.hints, word)
    if (current.hasClue) {
        return createStep(state)
    }

    return createStep(
        {
            ...state,
            hints: {
                ...state.hints,
                [word]: { ...current, hasClue: true },
            },
        },
        { type: "save" }
    )
}

const filterKnown = (words: ReadonlyArray<string>, list: ReadonlyArray<string>) =>
    [...new Set(words)].filter((word) => list.includes(word))

const filterKnownHints = (
    puzzle: Puzzle,
    hints: Readonly<Record<string, WordHint>> | undefined
): Record<string, WordHint> => {
    if (!hints) {
        return {}
    }

    const valid: Record<string, WordHint> = {}
    for (const [word, hint] of Object.entries(hints)) {
        if (!puzzle.targets.includes(word)) {
            continue
        }
        const letters = Math.max(0, Math.min(getMaximumExtraLetters(word), Math.floor(hint.letters)))
        const hasClue = Boolean(hint.hasClue && puzzle.clues?.[word])
        if (letters > 0 || hasClue) {
            valid[word] = { letters, hasClue }
        }
    }
    return valid
}

export const reconcileProgress = (puzzle: Puzzle, progress: Progress): Progress => {
    const words = [...progress.foundTargets, ...progress.foundBonus, ...progress.foundDirty]

    return {
        foundTargets: filterKnown(words, puzzle.targets),
        foundBonus: filterKnown(words, puzzle.bonusWords),
        foundDirty: filterKnown(words, puzzle.dirtyWords),
        hints: filterKnownHints(puzzle, progress.hints),
    }
}

const restoreProgress = (puzzle: Puzzle, state: PuzzleState, progress: Progress): PuzzleStep =>
    createStep({ ...state, trace: EMPTY_TRACE, ...reconcileProgress(puzzle, progress) })

export const reducePuzzle = (puzzle: Puzzle, state: PuzzleState, action: PuzzleAction): PuzzleStep => {
    switch (action.type) {
        case "tile":
        case "letter":
        case "backspace":
            return applyTraceAction(puzzle, state, action)
        case "submit":
            return submitWord(puzzle, state)
        case "reveal-letter":
            return revealLetter(puzzle, state, action.word)
        case "reveal-clue":
            return revealClue(puzzle, state, action.word)
        case "restore":
            return restoreProgress(puzzle, state, action.progress)
    }
}
