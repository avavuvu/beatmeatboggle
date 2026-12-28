import { beforeAll, describe, expect, it } from "vitest"
import { getUsedTiles } from "../../board/grid"
import { DICE } from "../../board/settings"
import dictionaryManager from "../../dictionary/DictionaryManager"
import { dirtyWords } from "../../dictionary/dirtyWords"
import { solve } from "../../dictionary/solver"
import { targetWords } from "../../dictionary/targetWords"
import { loadDictionaryFromDisk, loadDirtyWordsFromDisk } from "../dictionary"
import { generateBoard } from "."
import { findDeadTiles } from "./deadTiles"
import { seedPool } from "./pool"

const BOARDS_PER_KIND = 15

beforeAll(async () => {
    await Promise.all([loadDictionaryFromDisk(), loadDirtyWordsFromDisk()])
})

describe("word files", () => {
    it("only has target and dirty words that can be played", () => {
        const words = new Set(dictionaryManager.list)

        expect([...targetWords].filter((word) => !words.has(word))).toEqual([])
        expect([...dirtyWords].filter((word) => !words.has(word))).toEqual([])
    })

    it.each([4, 5])("only hides target words on %ix%i boards", (size) => {
        const hiddenWords = seedPool(size).words.map((entry) => entry.word)

        expect(hiddenWords.length).toBeGreaterThan(1000)
        expect(hiddenWords.filter((word) => !targetWords.has(word))).toEqual([])
    })
})

describe("findDeadTiles", () => {
    it("checks each tile, not each letter", () => {
        const letters = ["c", "a", "t", "b", "b", "b", "b", "b", "t"]

        expect(findDeadTiles(letters, 3, ["cat"])).toEqual([3, 4, 5, 6, 7, 8])
    })

    it("ignores bonus words unless one is the hidden word", () => {
        const letters = ["i", "s", "m", "s"]

        expect(targetWords.has("isms")).toBe(false)
        expect(findDeadTiles(letters, 2, ["isms"])).toHaveLength(4)
        expect(findDeadTiles(letters, 2, ["isms"], "isms")).toHaveLength(0)
    })
})

describe("generateBoard", () => {
    it.each(DICE)("gives every tile on a %s board a use", (dice) => {
        for (let index = 0; index < BOARDS_PER_KIND; index++) {
            const { letters, seedWord } = generateBoard(dice, `test-${index}`, 4)
            const usefulWords = [...solve(letters, 4)].filter(
                (word) => word === seedWord || targetWords.has(word)
            )

            expect(getUsedTiles({ size: 4, letters }, usefulWords).size).toBe(16)
        }
    })
})
