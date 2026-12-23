import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import GameManager from "./GameManager.svelte"
import toaster from "../Toaster.svelte"
import { reveal } from "./reveal"
import { loadSavedPlay, type GameSession } from "./gameSession"
import type { SavedGameState } from "$lib/session"

const LETTERS = ["c", "a", "t", "s", "e", "r", "q", "n", "o"]
const WORDS = ["cat", "tea", "sea", "ten", "net", "rat", "tar", "quern", "at"]

const createSession = (overrides: Partial<GameSession> = {}): GameSession => ({
    board: { size: 3, letters: LETTERS, time: 5 },
    seedWord: null,
    dateKey: "2026-12-01",
    saveKey: "2026-12-01",
    playerState: "practice",
    startsInHardMode: false,
    totalPossibleWords: WORDS,
    playerId: null,
    challengedBy: null,
    isArchive: false,
    opponentName: "Ava",
    match: { opponentWords: null, seedWord: null, boardDate: "2026-12-01", fairFight: false },
    ...overrides,
})

const startGame = (overrides: Partial<GameSession> = {}) => {
    const game = new GameManager(createSession(overrides))
    game.dispatch({ type: "start" })
    return game
}

const getTrace = (game: GameManager) => game.currentWord

const tapTiles = (game: GameManager, ...indices: Array<number>) => {
    for (const index of indices) {
        game.dispatch({ type: "tile", index })
    }
}

const typeText = (game: GameManager, text: string) => {
    for (const letter of text) {
        game.dispatch({ type: "letter", letter })
    }
}

const submitWord = (game: GameManager) => game.dispatch({ type: "submit" })

const getLastToast = () => toaster.toasts.at(-1)

beforeEach(() => {
    vi.useFakeTimers()
    toaster.toasts = []
    toaster.showToast = false
})

afterEach(() => {
    vi.useRealTimers()
})

describe("input", () => {
    it("is ignored until the game is playing", () => {
        const game = new GameManager(createSession())
        tapTiles(game, 0, 1)
        typeText(game, "ca")
        expect(getTrace(game)).toBe("")
    })

    it("hides the toast as soon as a new word is started, by typing or tapping", () => {
        const game = startGame()
        toaster.showToast = true
        typeText(game, "c")
        expect(toaster.showToast).toBe(false)

        toaster.showToast = true
        tapTiles(game, 1)
        expect(toaster.showToast).toBe(false)
    })
})

describe("submitting", () => {
    it("records a valid word, clears the trace and shows its score", () => {
        const game = startGame()
        typeText(game, "quern")
        submitWord(game)
        expect(game.foundWords).toEqual(["quern"])
        expect(getTrace(game)).toBe("")
        expect(getLastToast()?.type).toBe("word")
        expect(getLastToast()?.content.slice(1)).toEqual(["+6: 5-letter word", "+1: Rare letter bonus"])
    })

    it("rejects short, repeated and unknown words, clearing the trace each time", () => {
        const game = startGame()
        const attempt = (text: string) => {
            typeText(game, text)
            submitWord(game)
            expect(getTrace(game)).toBe("")
            return getLastToast()?.content[0]
        }

        expect(attempt("at")).toBe('"at" is not long enough')
        expect(attempt("cat")).toMatch(/\+2$/)
        expect(attempt("cat")).toBe("Word already found")
        expect(attempt("cae")).toBe('"cae" is not in the word list')
        expect(game.foundWords).toEqual(["cat"])
    })

    it("rejects three letter words in hard mode", () => {
        const game = startGame({ startsInHardMode: true })
        typeText(game, "cat")
        submitWord(game)
        expect(getLastToast()?.content[0]).toBe('"cat" is not long enough. You cannot play 3 letter words in Hard mode')
        expect(game.foundWords).toEqual([])
    })

    it("does nothing with an empty trace", () => {
        const game = startGame()
        submitWord(game)
        expect(toaster.toasts).toEqual([])
    })
})

describe("timer", () => {
    it("counts down each second and ends the game at zero", async () => {
        const game = startGame()
        await vi.advanceTimersByTimeAsync(3000)
        expect(game.secondsLeft).toBe(2)
        expect(game.gameState).toBe("playing")
        await vi.advanceTimersByTimeAsync(2000)
        expect(game.secondsLeft).toBe(0)
        expect(game.gameState).toBe("gameOver")
        await vi.advanceTimersByTimeAsync(3000)
        expect(game.secondsLeft).toBe(0)
    })

    it("stops while paused or backgrounded and carries on when resumed", async () => {
        const game = startGame()
        await vi.advanceTimersByTimeAsync(1000)
        game.dispatch({ type: "pause" })
        expect(game.gameState).toBe("paused")
        await vi.advanceTimersByTimeAsync(3000)
        expect(game.secondsLeft).toBe(4)
        tapTiles(game, 0)
        expect(getTrace(game)).toBe("")

        game.dispatch({ type: "resume" })
        await vi.advanceTimersByTimeAsync(1000)
        expect(game.secondsLeft).toBe(3)

        game.dispatch({ type: "suspend" })
        expect(game.gameState).toBe("backgrounded")
        await vi.advanceTimersByTimeAsync(2000)
        expect(game.secondsLeft).toBe(3)
        game.dispatch({ type: "resume" })
        expect(game.gameState).toBe("playing")
    })

    it("only allows hard mode before the first word", () => {
        const fresh = startGame()
        fresh.dispatch({ type: "enable-hard-mode" })
        expect(fresh.isHardMode).toBe(true)

        const started = startGame()
        typeText(started, "cat")
        submitWord(started)
        started.dispatch({ type: "enable-hard-mode" })
        expect(started.isHardMode).toBe(false)
    })
})

describe("reveal", () => {
    it("sorts missed words longest first, then alphabetically", () => {
        const result = reveal({
            session: createSession({
                totalPossibleWords: ["cat", "quern", "tea", "sear", "rat"],
                match: {
                    opponentWords: ["cat"],
                    seedWord: null,
                    boardDate: "2026-12-01",
                    fairFight: false,
                },
            }),
            foundWords: [],
            isHardMode: false,
        })

        expect(result.missedWords).toEqual(["quern", "sear", "rat", "tea"])
    })
})

describe("challenge comparison", () => {
    it("reuses a completed daily game when opening a challenge for that date", () => {
        const states: Record<string, SavedGameState> = {
            "2026-12-01": {
                foundWords: ["cat", "quern"],
                secondsLeft: 0,
                gameOver: true,
            },
            "2026-12-02": {
                foundWords: ["cat"],
                secondsLeft: 45,
                gameOver: false,
            },
        }
        const load = (key: string) => states[key] ?? null

        const completed = loadSavedPlay(
            {
                dateKey: "2026-12-01",
                saveKey: "2026-12-01_challenge_friend123",
                challengedBy: "friend123",
            },
            load
        )
        const unfinished = loadSavedPlay(
            {
                dateKey: "2026-12-02",
                saveKey: "2026-12-02_challenge_friend123",
                challengedBy: "friend123",
            },
            load
        )

        expect(completed?.gameOver).toBe(true)
        expect(completed?.foundWords).toEqual(["cat", "quern"])
        expect(unfinished).toBeNull()
    })
})
