import { solve } from "../../src/lib/dictionary/solver"
import { getUsedTiles, type Grid } from "../../src/lib/board/grid"
import type { PuzzleWord } from "./words"

export type Requirements = {
    minimumTargets: number
    maximumTargets: number
    minimumLongTargets: number
}

export type Candidate = {
    grid: Grid
    keyWord: string
    words: ReadonlyArray<PuzzleWord>
    targets: ReadonlyArray<PuzzleWord>
    countedTargets: number
    longTargets: number
    doubtfulWords: number
    bonusPerTarget: number
    familyShare: number
    startShare: number
    penalty: number
}

const LONG_LENGTH = 6
const MAXIMUM_PLURAL_SHARE = 0.25
const PENALTY_WEIGHTS = { doubtful: 4, bonus: 1, families: 2, starts: 2, keyWord: 0.5 }
const SUFFIXES = ["ings", "ing", "ers", "er", "est", "ed", "es", "ly", "s", "d", "r", "y"]
const MINIMUM_STEM_LENGTH = 3
const FAMILIAR_ZIPF = 4

export const getFamily = (word: string) => {
    const suffix = SUFFIXES.find(
        (ending) => word.endsWith(ending) && word.length - ending.length >= MINIMUM_STEM_LENGTH
    )
    const stem = suffix ? word.slice(0, -suffix.length) : word
    const single = stem.replace(/([^aeiou])\1$/, "$1")
    return single.length > MINIMUM_STEM_LENGTH ? single.replace(/e$/, "") : single
}

export const hasUnusedTile = (grid: Grid, words: ReadonlyArray<string>) =>
    getUsedTiles(grid, words).size < grid.letters.filter((letter) => letter !== null).length

const getLargestShare = (values: ReadonlyArray<string>) => {
    const counts = new Map<string, number>()
    for (const value of values) {
        counts.set(value, (counts.get(value) ?? 0) + 1)
    }
    return Math.max(...counts.values()) / values.length
}

export const getBoardWords = (grid: Grid, dictionary: ReadonlyMap<string, PuzzleWord>) =>
    [...solve(grid.letters, grid.size)].flatMap((word) => dictionary.get(word) ?? [])

export const evaluateBoard = (
    grid: Grid,
    keyWord: string,
    words: ReadonlyArray<PuzzleWord>,
    requirements: Requirements
): Candidate | null => {
    const targets = words.filter((word) => word.kind === "target")
    const counted = targets.filter((word) => !word.isPlural)
    const longTargets = counted.filter((word) => word.word.length >= LONG_LENGTH).length

    if (
        counted.length < requirements.minimumTargets ||
        counted.length > requirements.maximumTargets ||
        longTargets < requirements.minimumLongTargets ||
        1 - counted.length / targets.length > MAXIMUM_PLURAL_SHARE ||
        !targets.some((word) => word.word === keyWord) ||
        hasUnusedTile(grid, targets.map((word) => word.word))
    ) {
        return null
    }

    const doubtfulWords = words.filter((word) => word.isDoubtful).length
    const bonusPerTarget = words.filter((word) => word.kind === "bonus").length / targets.length
    const familyShare = new Set(counted.map((word) => getFamily(word.word))).size / counted.length
    const startShare = getLargestShare(counted.map((word) => word.word[0]))
    const keyWordZipf = words.find((word) => word.word === keyWord)?.zipf ?? 0

    return {
        grid,
        keyWord,
        words,
        targets,
        countedTargets: counted.length,
        longTargets,
        doubtfulWords,
        bonusPerTarget,
        familyShare,
        startShare,
        penalty:
            PENALTY_WEIGHTS.doubtful * (doubtfulWords / targets.length) +
            PENALTY_WEIGHTS.bonus * bonusPerTarget +
            PENALTY_WEIGHTS.families * (1 - familyShare) +
            PENALTY_WEIGHTS.starts * startShare +
            PENALTY_WEIGHTS.keyWord * Math.max(0, FAMILIAR_ZIPF - keyWordZipf),
    }
}

export const pickBest = (candidates: ReadonlyArray<Candidate>, count: number, usedFamilies: Set<string>) => {
    const picked: Array<Candidate> = []
    for (const candidate of candidates.toSorted((a, b) => a.penalty - b.penalty)) {
        const family = getFamily(candidate.keyWord)
        if (picked.length === count) {
            break
        }
        if (usedFamilies.has(family)) {
            continue
        }

        usedFamilies.add(family)
        picked.push(candidate)
    }
    return picked
}
