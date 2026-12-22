import { describe, expect, it } from "vitest"
import { createInitialState, reduce, type Rules } from "./timedGame"

const RULES: Rules = {
    grid: { size: 3, letters: ["c", "a", "t", "s", "e", "r", "q", "n", "o"] },
    words: ["cat", "tea", "sea"],
}

describe("timed game reducer", () => {
    it("emits stop-timer, save and finish when the final second ticks down", () => {
        const playing = reduce(RULES, createInitialState(1), { type: "start" }).state
        const step = reduce(RULES, playing, { type: "tick" })

        expect(step.state.status).toBe("gameOver")
        expect(step.state.secondsLeft).toBe(0)
        expect(step.effects).toEqual([{ type: "stop-timer" }, { type: "save" }, { type: "finish" }])
    })

    it("restores saved progress without claiming the timer is running", () => {
        const initial = createInitialState(180)
        const inProgress = reduce(RULES, initial, {
            type: "restore",
            saved: { foundWords: ["cat"], secondsLeft: 42, gameOver: false, hardMode: true },
        })

        expect(inProgress.state.status).toBe("backgrounded")
        expect(inProgress.state.found).toEqual(["cat"])
        expect(inProgress.state.secondsLeft).toBe(42)
        expect(inProgress.state.isHardMode).toBe(true)

        const finished = reduce(RULES, initial, {
            type: "restore",
            saved: { foundWords: ["cat"], secondsLeft: 0, gameOver: true },
        })

        expect(finished.state.status).toBe("gameOver")
    })

    it("saves when hard mode is turned on, and only the first time", () => {
        const enabled = reduce(RULES, createInitialState(180), { type: "enable-hard-mode" })
        expect(enabled.state.isHardMode).toBe(true)
        expect(enabled.effects).toEqual([{ type: "save" }])

        expect(reduce(RULES, enabled.state, { type: "enable-hard-mode" }).effects).toEqual([])
    })
})
