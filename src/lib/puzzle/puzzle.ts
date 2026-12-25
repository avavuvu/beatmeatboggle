import { getTileText, type Grid } from "$lib/board/grid"
import { scoreSolo, scoreWord } from "$lib/game/scoring"

export type Rank = {
    readonly name: string
    readonly points: number
}

export type Puzzle = {
    readonly id: string
    readonly grid: Grid
    readonly keyWord: string | null
    readonly targets: ReadonlyArray<string>
    readonly bonusWords: ReadonlyArray<string>
    readonly dirtyWords: ReadonlyArray<string>
    readonly ranks: ReadonlyArray<Rank>
}

export type WordKind = "target" | "bonus" | "dirty"

export type FoundWords = {
    readonly foundTargets: ReadonlyArray<string>
    readonly foundBonus: ReadonlyArray<string>
    readonly foundDirty: ReadonlyArray<string>
}

export type WordGroup = {
    readonly found: ReadonlyArray<string>
    readonly total: number
    readonly bonus: ReadonlyArray<string>
    readonly dirty: ReadonlyArray<string>
}

export type LengthGroup = WordGroup & {
    readonly length: number
}

export const MINIMUM_WORD_LENGTH = 4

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

const getBoardContext = (puzzle: Puzzle) => ({ seedWord: puzzle.keyWord, boardDate: null })

export const getScore = (puzzle: Puzzle, words: ReadonlyArray<string>) =>
    scoreSolo({ words, board: getBoardContext(puzzle) })

export const getWordScore = (puzzle: Puzzle, word: string) =>
    scoreWord({ word, match: { ...getBoardContext(puzzle), opponentWords: null, fairFight: false } })

export const getWordPoints = (puzzle: Puzzle, word: string) => getWordScore(puzzle, word).points

export const getMaximumScore = (puzzle: Puzzle) => getScore(puzzle, puzzle.targets)

export const getRankIndex = (puzzle: Puzzle, score: number) =>
    puzzle.ranks.findLastIndex((rank) => score >= rank.points)

const getTargetLengths = (puzzle: Puzzle) =>
    [...new Set(puzzle.targets.map((word) => word.length))].sort((a, b) => a - b)

const getSorted = (words: ReadonlyArray<string>) => words.toSorted((a, b) => a.localeCompare(b))

const getWordGroup = (
    puzzle: Puzzle,
    found: FoundWords,
    isInGroup: (word: string) => boolean
): WordGroup => ({
    found: getSorted(found.foundTargets.filter(isInGroup)),
    total: puzzle.targets.filter(isInGroup).length,
    bonus: getSorted(found.foundBonus.filter(isInGroup)),
    dirty: getSorted(found.foundDirty.filter(isInGroup)),
})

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

export const getHintBlank = (letter: string, length: number) => {
    const start = getTileText(letter)
    return start + "_".repeat(Math.max(0, length - start.length))
}
