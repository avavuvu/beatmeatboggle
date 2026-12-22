import { describe, expect, it } from "vitest"
import { parseSavedGame } from "./gameState"

describe("saved games", () => {
    it("loads every shape that has been saved since launch", () => {
        const oldest = { foundWords: ["cat"], secondsLeft: 12, gameOver: false }
        const signedIn = {
            foundWords: ["cat", "tea"],
            secondsLeft: 0,
            gameOver: true,
            average: 41,
            hardMode: true,
            cached: true,
        }

        expect(parseSavedGame(JSON.stringify(oldest))).toEqual(oldest)
        expect(parseSavedGame(JSON.stringify(signedIn))).toEqual(signedIn)
    })

    it("ignores anything without found words and a timer", () => {
        expect(parseSavedGame(null)).toBeNull()
        expect(parseSavedGame("not json")).toBeNull()
        expect(parseSavedGame(JSON.stringify({ foundWords: "cat", secondsLeft: 3 }))).toBeNull()
        expect(parseSavedGame(JSON.stringify({ foundWords: [], secondsLeft: "3" }))).toBeNull()
        expect(parseSavedGame(JSON.stringify({ gameOver: true }))).toBeNull()
    })
})
