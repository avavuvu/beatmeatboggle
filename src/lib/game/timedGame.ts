import { checkWord, type WordProblem } from "./checkWord"
import type { Grid } from "../board/grid"
import type { InputAction } from "../board/keyboard"
import { EMPTY_TRACE, getTraceWord, reduceTrace, type Trace, type TraceAction } from "../board/trace"
import type { SavedGameState } from "../session"

export type Status = "playing" | "loading" | "gameOver" | "paused" | "backgrounded"

export type TimedState = {
    readonly status: Status
    readonly found: ReadonlyArray<string>
    readonly trace: Trace
    readonly secondsLeft: number
    readonly isHardMode: boolean
}

export type Rules = {
    readonly grid: Grid
    readonly words: ReadonlyArray<string>
}

export type Action =
    | InputAction
    | { type: "start" }
    | { type: "tick" }
    | { type: "pause" }
    | { type: "suspend" }
    | { type: "resume" }
    | { type: "enable-hard-mode" }
    | { type: "hold", status: "loading" | "backgrounded" }
    | { type: "restore", saved: SavedGameState }

export type Effect =
    | { type: "accepted", word: string }
    | { type: "rejected", word: string, problem: WordProblem }
    | { type: "hide-toast" }
    | { type: "start-timer" }
    | { type: "stop-timer" }
    | { type: "save" }
    | { type: "finish" }

export type Step = {
    readonly state: TimedState
    readonly effects: ReadonlyArray<Effect>
}

export const createInitialState = (
    secondsLeft: number,
    isHardMode = false
): TimedState => ({
    status: "loading",
    found: [],
    trace: EMPTY_TRACE,
    secondsLeft,
    isHardMode,
})

const createStep = (state: TimedState, ...effects: Array<Effect>): Step => ({
    state,
    effects,
})

export const isPaused = (state: TimedState) =>
    state.status === "paused" || state.status === "backgrounded"

const startPlaying = (state: TimedState) =>
    createStep({ ...state, status: "playing" }, { type: "start-timer" })

const stopPlaying = (state: TimedState, status: "paused" | "backgrounded") => {
    if (state.status !== "playing") {
        return createStep(state)
    }

    return createStep(
        { ...state, status },
        { type: "stop-timer" },
        { type: "save" }
    )
}

const tick = (state: TimedState): Step => {
    if (state.status !== "playing") {
        return createStep(state)
    }

    const secondsLeft = state.secondsLeft - 1
    if (secondsLeft > 0) {
        return createStep({ ...state, secondsLeft }, { type: "save" })
    }

    return createStep(
        { ...state, secondsLeft: 0, status: "gameOver" },
        { type: "stop-timer" },
        { type: "save" },
        { type: "finish" }
    )
}

const applyTraceAction = ({ grid }: Rules, state: TimedState, action: TraceAction): Step => {
    if (state.status !== "playing") {
        return createStep(state)
    }

    return createStep(
        { ...state, trace: reduceTrace(grid, state.trace, action) },
        { type: "hide-toast" }
    )
}

const submitWord = ({ grid, words }: Rules, state: TimedState): Step => {
    if (state.status !== "playing") {
        return createStep(state)
    }

    const word = getTraceWord(grid, state.trace)
    if (word.length === 0) {
        return createStep(state)
    }

    const cleared = { ...state, trace: EMPTY_TRACE }
    const problem = checkWord({
        word,
        foundWords: state.found,
        totalPossibleWords: words,
        hardMode: state.isHardMode,
    })

    if (problem) {
        return createStep(cleared, { type: "rejected", word, problem })
    }

    return createStep(
        { ...cleared, found: [...state.found, word] },
        { type: "accepted", word },
        { type: "save" }
    )
}

const enableHardMode = (state: TimedState): Step => {
    if (state.found.length > 0 || state.isHardMode) {
        return createStep(state)
    }

    return createStep({ ...state, isHardMode: true }, { type: "save" })
}

export const reduce = (rules: Rules, state: TimedState, action: Action): Step => {
    switch (action.type) {
        case "tile":
        case "letter":
        case "backspace":
            return applyTraceAction(rules, state, action)
        case "submit":
            return submitWord(rules, state)
        case "start":
            return startPlaying(state)
        case "resume":
            return isPaused(state) ? startPlaying(state) : createStep(state)
        case "pause":
            return stopPlaying(state, "paused")
        case "suspend":
            return stopPlaying(state, "backgrounded")
        case "tick":
            return tick(state)
        case "enable-hard-mode":
            return enableHardMode(state)
        case "hold":
            return createStep({ ...state, status: action.status })
        case "restore":
            return createStep({
                ...state,
                found: action.saved.foundWords,
                secondsLeft: action.saved.secondsLeft,
                isHardMode: action.saved.hardMode ?? state.isHardMode,
                trace: EMPTY_TRACE,
                status: action.saved.gameOver ? "gameOver" : "backgrounded",
            })
    }
}

export const createSavedGame = (
    state: TimedState,
    extras: {
        average: number | undefined
        hardModeAverage?: boolean
        isCached: boolean
    }
): SavedGameState => ({
    foundWords: Array.from(state.found),
    secondsLeft: state.secondsLeft,
    gameOver: state.status === "gameOver",
    average: extras.average,
    hardMode: state.isHardMode,
    ...(extras.hardModeAverage ? { hardModeAverage: true } : {}),
    ...(extras.isCached ? { cached: true } : {}),
})
