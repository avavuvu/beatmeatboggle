import { getTileText, splitIntoTiles, type Grid } from "../board/grid"
import {
    HIDDEN_WORD_POINTS,
    RARE_LETTER_POINTS,
    RARE_LETTERS,
    wordLengthToPoints,
} from "../game/scoring"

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
    readonly clues?: Readonly<Record<string, string | undefined>>
}

export type WordKind = "target" | "bonus" | "dirty"

export type WordHint = {
    readonly letters: number
    readonly hasClue: boolean
}

export const EMPTY_WORD_HINT: WordHint = { letters: 0, hasClue: false }
export const CLUE_HINT_COST = 1
export const LETTER_HINT_COST = 2

export type PuzzleScoreItem = {
    readonly points: number
    readonly reason: "length" | "bonus" | "dirty" | "key word" | "rare letter" | "hint"
}

export type PuzzleWordScore = {
    readonly points: number
    readonly breakdown: ReadonlyArray<PuzzleScoreItem>
}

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
export const PERFECTIONIST_RANK_NAME = "Perfectionist"

export const isPerfectionist = (puzzle: Puzzle, found: FoundWords) =>
    puzzle.bonusWords.length + puzzle.dirtyWords.length > 0 &&
    found.foundTargets.length === puzzle.targets.length &&
    found.foundBonus.length === puzzle.bonusWords.length &&
    found.foundDirty.length === puzzle.dirtyWords.length

export const getRankName = (puzzle: Puzzle, found: FoundWords) => {
    if (isPerfectionist(puzzle, found)) {
        return PERFECTIONIST_RANK_NAME
    }

    const index = getRankIndex(puzzle, getScore(puzzle, found))
    return puzzle.ranks[index]?.name ?? null
}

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

const getTargetWordBreakdown = (puzzle: Puzzle, word: string): Array<PuzzleScoreItem> => {
    const items: Array<PuzzleScoreItem> = [
        { points: wordLengthToPoints(word), reason: "length" },
    ]

    if (word === puzzle.keyWord) {
        items.push({ points: HIDDEN_WORD_POINTS, reason: "key word" })
    }
    if (RARE_LETTERS.test(word)) {
        items.push({ points: RARE_LETTER_POINTS, reason: "rare letter" })
    }

    return items
}

export const getHintCost = (puzzle: Puzzle, word: string, hint: WordHint = EMPTY_WORD_HINT) => {
    const raw = hint.letters * LETTER_HINT_COST + (hint.hasClue ? CLUE_HINT_COST : 0)
    if (raw <= 0) {
        return 0
    }

    const fullPoints = getTargetWordBreakdown(puzzle, word).reduce(
        (total, item) => total + item.points,
        0
    )
    return Math.min(fullPoints, raw)
}

export const getWordScore = (
    puzzle: Puzzle,
    word: string,
    kind: WordKind | null = getWordKind(puzzle, word),
    hint: WordHint = EMPTY_WORD_HINT
): PuzzleWordScore => {
    if (kind === null) {
        return { points: 0, breakdown: [] }
    }

    const targetBreakdown = getTargetWordBreakdown(puzzle, word)
    const fullPoints = targetBreakdown.reduce((total, item) => total + item.points, 0)

    if (kind === "target") {
        const hintCost = Math.min(
            fullPoints,
            hint.letters * LETTER_HINT_COST + (hint.hasClue ? CLUE_HINT_COST : 0)
        )
        const breakdown =
            hintCost > 0
                ? [...targetBreakdown, { points: -hintCost, reason: "hint" as const }]
                : targetBreakdown
        return { points: fullPoints - hintCost, breakdown }
    }

    const points = Math.floor(fullPoints / 2)
    return { points, breakdown: [{ points, reason: kind }] }
}

export const getWordPoints = (
    puzzle: Puzzle,
    word: string,
    kind: WordKind | null = getWordKind(puzzle, word),
    hint: WordHint = EMPTY_WORD_HINT
) => getWordScore(puzzle, word, kind, hint).points

export const getScore = (puzzle: Puzzle, found: FoundWords) =>
    found.foundTargets.reduce(
        (total, word) => total + getWordPoints(puzzle, word, "target", getWordHint(found.hints, word)),
        0
    ) +
    found.foundBonus.reduce((total, word) => total + getWordPoints(puzzle, word, "bonus"), 0) +
    found.foundDirty.reduce((total, word) => total + getWordPoints(puzzle, word, "dirty"), 0)

export const getMaximumScore = (puzzle: Puzzle) =>
    puzzle.targets.reduce((total, word) => total + getWordPoints(puzzle, word, "target"), 0)

export const getRankIndex = (puzzle: Puzzle, score: number) =>
    puzzle.ranks.findLastIndex((rank) => score >= rank.points)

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
