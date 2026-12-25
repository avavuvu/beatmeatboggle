import { beforeAll, describe, expect, it } from "vitest"
import {
    areAdjacent,
    findPath,
    getUsedTiles,
    findTilePath,
    getNeighbours,
    getSquareNeighbours,
    getTileAtPoint,
    rotateGrid,
    rotateIndex,
    splitIntoTiles,
} from "./grid"
import { solve } from "../dictionary/solver"
import dictionaryManager from "../dictionary/DictionaryManager"

const board = ["c", "a", "t", "s", "q", "e", "r", "o", "n"]

beforeAll(() => {
    dictionaryManager.init(
        ["cat", "cats", "act", "tea", "rat", "tar", "rot", "queen", "quern", "sea", "ten", "net", "aaa"].join("\n")
    )
})

describe("adjacency", () => {
    it("lists neighbours in a fixed order and stays inside the grid", () => {
        expect(getSquareNeighbours(4, 3)).toEqual([7, 1, 3, 0, 6, 5, 2, 8])
        expect(getSquareNeighbours(0, 3)).toEqual([3, 1, 4])
        expect(getSquareNeighbours(2, 3)).toEqual([5, 1, 4])
        expect(getSquareNeighbours(8, 3)).toEqual([5, 7, 4])
        expect(getSquareNeighbours(5, 4)).toEqual([9, 1, 4, 0, 8, 6, 2, 10])
    })

    it("never treats tiles off the grid as adjacent", () => {
        const grid = { letters: board, size: 3 }
        expect(areAdjacent(grid, 0, 4)).toBe(true)
        expect(areAdjacent(grid, 2, 3)).toBe(false)
        expect(areAdjacent(grid, 0, -1)).toBe(false)
        expect(areAdjacent(grid, 6, 9)).toBe(false)
    })
})

describe("paths", () => {
    it("treats qu as one tile", () => {
        expect(splitIntoTiles("quest")).toEqual(["q", "e", "s", "t"])
        expect(splitIntoTiles("cat")).toEqual(["c", "a", "t"])
    })

    it("finds paths for words without reusing tiles", () => {
        const grid = { letters: board, size: 3 }
        expect(findPath(grid, "cat")).toEqual([0, 1, 2])
        expect(findPath(grid, "quate")).toEqual([4, 1, 2, 5])
        expect(findPath(grid, "rot")).toBeNull()
        expect(findPath(grid, "aa")).toBeNull()
        expect(findPath(grid, "")).toEqual([])
    })

    it("breaks ties in neighbour order when multiple tiles match", () => {
        const letters = ["c", "a", "x", "a", "x", "x", "x", "x", "x"]
        expect(findPath({ letters, size: 3 }, "ca")).toEqual([0, 3])
    })

    it("backtracks when the first choice is a dead end", () => {
        const letters = ["a", "b", "x", "x", "x", "b", "x", "x", "x", "x", "c", "x", "x", "x", "x", "x"]
        expect(findTilePath({ letters, size: 4 }, ["a", "b", "c"])).toEqual([0, 5, 10])
    })
})

describe("solver", () => {
    it("finds every dictionary word on the board, reading q as qu", () => {
        const letters = ["c", "a", "t", "s", "e", "r", "q", "n", "o"]
        expect([...solve(letters, 3)].sort()).toEqual(["cat", "net", "quern", "rat", "sea", "tar", "tea", "ten"])
    })

    it("never reuses a tile in one word", () => {
        expect([...solve(["a", "a", "x", "x"], 2)]).toEqual([])
    })
})

describe("gaps", () => {
    const holed = { size: 3, letters: ["c", "a", "t", null, null, "e", "r", "o", "n"] }

    it("never treats a gap as a neighbour", () => {
        expect(getNeighbours(holed, 0)).toEqual([1])
        expect(getNeighbours(holed, 7)).toEqual([6, 8, 5])
    })

    it("routes paths around gaps", () => {
        expect(findPath(holed, "cat")).toEqual([0, 1, 2])
        expect(findPath(holed, "co")).toBeNull()
        expect(findPath(holed, "ten")).toEqual([2, 5, 8])
    })

    it("ignores touches on a gap or near corners", () => {
        expect(getTileAtPoint(holed, 0.5, 1.5)).toBe(-1)
        expect(getTileAtPoint(holed, 0.05, 0.05)).toBe(-1)
        expect(getTileAtPoint(holed, 2.5, 1.5)).toBe(5)
    })

    it("skips gaps when solving", () => {
        expect([...solve(holed.letters, 3)].sort()).toEqual(["cat", "net", "tea", "ten"])
    })
})

describe("rotation", () => {
    it("turns the board clockwise and back again", () => {
        expect(rotateIndex(0, 3, 1)).toBe(2)
        expect(rotateIndex(2, 3, 1)).toBe(8)
        expect(rotateIndex(4, 3, 1)).toBe(4)
        expect(rotateIndex(rotateIndex(5, 4, 1), 4, -1)).toBe(5)
        expect(rotateIndex(7, 4, 4)).toBe(7)
    })

    it("moves letters and gaps together", () => {
        const holed = { size: 2, letters: ["a", "b", null, "d"] }
        expect(rotateGrid(holed, 1).letters).toEqual([null, "a", "d", "b"])
    })
})

describe("used tiles", () => {
    const grid = { size: 2, letters: ["a", "t", "t", "q"] }

    it("includes every path a word can take", () => {
        expect(getUsedTiles(grid, ["at"])).toEqual(new Set([0, 1, 2]))
    })

    it("treats qu as one tile", () => {
        expect(getUsedTiles(grid, ["qua"])).toEqual(new Set([3, 0]))
    })

    it("uses nothing when no words are left", () => {
        expect(getUsedTiles(grid, []).size).toBe(0)
    })
})
