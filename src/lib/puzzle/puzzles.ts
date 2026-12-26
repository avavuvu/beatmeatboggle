import type { Puzzle } from "./puzzle"
import testPuzzles from "./testPuzzles.json"

export const PUZZLES: ReadonlyArray<Puzzle> = testPuzzles

export type IndexedPuzzle = {
    readonly number: number
    readonly slug: string
    readonly puzzle: Puzzle
}

export const getIndexedPuzzles = (): ReadonlyArray<IndexedPuzzle> =>
    PUZZLES.map((puzzle, index) => ({
        number: index + 1,
        slug: String(index + 1),
        puzzle,
    }))

export const findPuzzleByParam = (param: string): IndexedPuzzle | null => {
    const asNumber = Number(param)
    if (Number.isInteger(asNumber) && asNumber >= 1 && asNumber <= PUZZLES.length) {
        return {
            number: asNumber,
            slug: String(asNumber),
            puzzle: PUZZLES[asNumber - 1],
        }
    }

    const index = PUZZLES.findIndex((puzzle) => puzzle.id === param)
    if (index !== -1) {
        return {
            number: index + 1,
            slug: String(index + 1),
            puzzle: PUZZLES[index],
        }
    }

    return null
}
