export type WordProblem =
    | "too short"
    | "too short for hard mode"
    | "already found"
    | "not in word list"

const MIN_WORD_LENGTH = 3
const HARD_MODE_MIN_WORD_LENGTH = 4

export const minWordLength = (hardMode: boolean) =>
    hardMode ? HARD_MODE_MIN_WORD_LENGTH : MIN_WORD_LENGTH

export const checkWord = ({
    word,
    foundWords,
    totalPossibleWords,
    hardMode,
}: {
    word: string
    foundWords: ReadonlyArray<string>
    totalPossibleWords: ReadonlyArray<string>
    hardMode: boolean
}): WordProblem | null => {
    if (word.length < MIN_WORD_LENGTH) return "too short"
    if (word.length < minWordLength(hardMode)) return "too short for hard mode"
    if (foundWords.includes(word)) return "already found"
    if (!totalPossibleWords.includes(word)) return "not in word list"
    return null
}

export const describeWordProblem = ({
    word,
    problem,
}: {
    word: string
    problem: WordProblem
}) => {
    switch (problem) {
        case "too short":
            return `"${word}" is not long enough`
        case "too short for hard mode":
            return `"${word}" is not long enough. You cannot play 3 letter words in Hard mode`
        case "already found":
            return "Word already found"
        case "not in word list":
            return `"${word}" is not in the word list`
    }
}
