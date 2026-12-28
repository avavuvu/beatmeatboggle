import { getTileText, splitIntoTiles, type Grid } from "../board/grid"
import {
    HIDDEN_WORD_POINTS,
    RARE_LETTER_POINTS,
    RARE_LETTERS,
    wordLengthToPoints,
} from "../game/scoring"

export type Puzzle = {
    readonly id: string
    readonly grid: Grid
    readonly keyWord: string | null
    readonly targets: ReadonlyArray<string>
    readonly bonusWords: ReadonlyArray<string>
    readonly dirtyWords: ReadonlyArray<string>
    readonly clues?: Readonly<Record<string, string | undefined>>
}

export type WordKind = "target" | "bonus" | "dirty"

export type WordHint = {
    readonly letters: number
    readonly hasClue: boolean
}

export const EMPTY_WORD_HINT: WordHint = { letters: 0, hasClue: false }

export type WordReason = "length" | "bonus" | "dirty" | "key word" | "rare letter"

export type FoundWords = {
    readonly foundTargets: ReadonlyArray<string>
    readonly foundBonus: ReadonlyArray<string>
    readonly foundDirty: ReadonlyArray<string>
    readonly hints?: Readonly<Record<string, WordHint>>
}

export type WordGroup = {
    readonly found: ReadonlyArray<string>
    readonly remaining: ReadonlyArray<string>
    readonly total: number
    readonly bonus: ReadonlyArray<string>
    readonly dirty: ReadonlyArray<string>
}

export type LengthGroup = WordGroup & {
    readonly length: number
}

export const MINIMUM_WORD_LENGTH = 4
export const COMPLETE_PERCENT = 100
export const HINTED_MAXIMUM_PERCENT = 149
export const PERCENT_LEVELS = [0, 15, 40, 70, 100, 125, 150, 175] as const

export const getWordKind = (puzzle: Puzzle, word: string): WordKind | null => {
    if (puzzle.targets.includes(word)) {
        return "target"
    }
    if (puzzle.dirtyWords.includes(word)) {
        return "dirty"
    }
    if (puzzle.bonusWords.includes(word)) {
        return "bonus"
    }

    return null
}

export const getWordHint = (
    hints: Readonly<Record<string, WordHint>> | undefined,
    word: string
): WordHint => hints?.[word] ?? EMPTY_WORD_HINT

export const getTargetPoints = (puzzle: Puzzle, word: string) =>
    wordLengthToPoints(word) +
    (word === puzzle.keyWord ? HIDDEN_WORD_POINTS : 0) +
    (RARE_LETTERS.test(word) ? RARE_LETTER_POINTS : 0)

export const getWordReasons = (puzzle: Puzzle, word: string, kind: WordKind): Array<WordReason> => {
    if (kind !== "target") {
        return [kind]
    }

    const reasons: Array<WordReason> = ["length"]
    if (word === puzzle.keyWord) {
        reasons.push("key word")
    }
    if (RARE_LETTERS.test(word)) {
        reasons.push("rare letter")
    }
    return reasons
}

const getTotalPoints = (puzzle: Puzzle, words: ReadonlyArray<string>) =>
    words.reduce((total, word) => total + getTargetPoints(puzzle, word), 0)

export const getMaximumScore = (puzzle: Puzzle) => getTotalPoints(puzzle, puzzle.targets)

export const isPuzzleComplete = (puzzle: Puzzle, found: FoundWords) =>
    found.foundTargets.length === puzzle.targets.length

export const hasUsedHints = (found: FoundWords) =>
    Object.values(found.hints ?? {}).some((hint) => hint.hasClue || hint.letters > 0)

export const getBonusCount = (found: FoundWords) =>
    found.foundBonus.length + found.foundDirty.length

const getBonusPercent = (puzzle: Puzzle, found: FoundWords) =>
    puzzle.bonusWords.length === 0
        ? 0
        : Math.min(100, Math.floor((getBonusCount(found) * 100) / puzzle.bonusWords.length))

const getMaximumPercent = (puzzle: Puzzle, found: FoundWords) => {
    if (puzzle.bonusWords.length === 0) {
        return COMPLETE_PERCENT
    }
    return hasUsedHints(found) ? HINTED_MAXIMUM_PERCENT : COMPLETE_PERCENT * 2
}

export const getPercent = (puzzle: Puzzle, found: FoundWords) => {
    if (!isPuzzleComplete(puzzle, found)) {
        return Math.floor(
            (getTotalPoints(puzzle, found.foundTargets) * 100) / getMaximumScore(puzzle)
        )
    }

    return Math.min(
        COMPLETE_PERCENT + getBonusPercent(puzzle, found),
        getMaximumPercent(puzzle, found)
    )
}

export const getLevelIndex = (percent: number) =>
    PERCENT_LEVELS.findLastIndex((level) => percent >= level)

export type BonusGoal = { readonly percent: number, readonly wordsNeeded: number }

export const getNextBonusGoal = (puzzle: Puzzle, found: FoundWords): BonusGoal | null => {
    const percent = getPercent(puzzle, found)
    const maximum = getMaximumPercent(puzzle, found)
    const next = [...PERCENT_LEVELS, COMPLETE_PERCENT * 2].find(
        (level) => level > COMPLETE_PERCENT && level > percent && level <= maximum
    )
    if (next === undefined) {
        return null
    }

    const wordsForLevel = Math.ceil(((next - COMPLETE_PERCENT) * puzzle.bonusWords.length) / 100)
    return { percent: next, wordsNeeded: wordsForLevel - getBonusCount(found) }
}

const getTargetLengths = (puzzle: Puzzle) =>
    [...new Set(puzzle.targets.map((word) => word.length))].sort((a, b) => a - b)

const getSorted = (words: ReadonlyArray<string>) => words.toSorted((a, b) => a.localeCompare(b))

const getWordGroup = (
    puzzle: Puzzle,
    found: FoundWords,
    isInGroup: (word: string) => boolean
): WordGroup => {
    const groupTargets = puzzle.targets.filter(isInGroup)
    const foundInGroup = getSorted(found.foundTargets.filter(isInGroup))
    const remaining = getSorted(groupTargets.filter((word) => !found.foundTargets.includes(word)))

    return {
        found: foundInGroup,
        remaining,
        total: groupTargets.length,
        bonus: getSorted(found.foundBonus.filter(isInGroup)),
        dirty: getSorted(found.foundDirty.filter(isInGroup)),
    }
}

export const getLengthGroups = (puzzle: Puzzle, found: FoundWords): Array<LengthGroup> => {
    const lengths = [
        ...new Set([
            ...getTargetLengths(puzzle),
            ...found.foundBonus.map((word) => word.length),
            ...found.foundDirty.map((word) => word.length),
        ]),
    ].sort((a, b) => a - b)

    return lengths.map((length) => ({
        length,
        ...getWordGroup(puzzle, found, (word) => word.length === length),
    }))
}

export type HintCell = WordGroup & {
    readonly length: number
}

export type HintRow = {
    readonly letter: string
    readonly cells: ReadonlyArray<HintCell>
}

export type HintGrid = {
    readonly lengths: ReadonlyArray<number>
    readonly rows: ReadonlyArray<HintRow>
}

export const getHintGrid = (puzzle: Puzzle, found: FoundWords): HintGrid => {
    const lengths = getTargetLengths(puzzle)
    const letters = [...new Set(puzzle.targets.map((word) => word[0]))].sort()

    return {
        lengths,
        rows: letters.map((letter) => ({
            letter,
            cells: lengths.map((length) => ({
                length,
                ...getWordGroup(
                    puzzle,
                    found,
                    (word) => word[0] === letter && word.length === length
                ),
            })),
        })),
    }
}

export const getMaximumExtraLetters = (word: string) =>
    Math.max(0, splitIntoTiles(word).length - 2)

export const getBlankParts = (word: string, extraLetters = 0) => {
    const tiles = splitIntoTiles(word)
    const revealedTiles = Math.min(tiles.length, 1 + Math.max(0, extraLetters))
    const shown = tiles.slice(0, revealedTiles).map(getTileText).join("")
    const hiddenLength = Math.max(0, word.length - shown.length)
    return { shown, hiddenLength }
}

export const getHintBlank = (word: string, extraLetters = 0) => {
    const { shown, hiddenLength } = getBlankParts(word, extraLetters)
    return shown + "_".repeat(hiddenLength)
}
