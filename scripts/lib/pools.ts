import { targetWords } from "../../src/lib/dictionary/targetWords"
import { cumulative } from "../../src/lib/server/generation/rng"
import { allWords, isPlaceable, isPluralOnly, zipfOf } from "./words"
import { ladderWeight } from "./ladders"

export type BoardSize = 4 | 5

export const SEED_LENGTHS: Record<BoardSize, [number, number]> = {
    4: [8, 10],
    5: [9, 12],
}

export type Pool = {
    name: string
    words: string[]
    weights?: number[]
}

const inRange = (w: string, [min, max]: [number, number]) => w.length >= min && w.length <= max

export const curatedPool = (size: BoardSize): Pool => ({
    name: `curated${size}`,
    words: allWords().filter((w) => inRange(w, SEED_LENGTHS[size]) && !isPluralOnly(w) && isPlaceable(w)),
})

export const ladderPool = (size: BoardSize): Pool => {
    const words = curatedPool(size).words.filter((word) => zipfOf(word) >= 1 && targetWords.has(word))
    return { name: `ladder${size}`, words, weights: cumulative(words.map(ladderWeight)) }
}
