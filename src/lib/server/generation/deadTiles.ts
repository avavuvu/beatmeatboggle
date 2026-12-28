import { getUsedTiles } from "../../board/grid"
import { targetWords } from "../../dictionary/targetWords"

export const findDeadTiles = (
    letters: ReadonlyArray<string>,
    size: number,
    words: Iterable<string>,
    seedWord: string | null = null
): Array<number> => {
    if (targetWords.size === 0) {
        throw new Error("target words not loaded")
    }

    const usefulWords = [...words].filter(
        (word) => word === seedWord || targetWords.has(word)
    )
    const usedTiles = getUsedTiles({ size, letters }, usefulWords)

    return [...letters.keys()].filter((index) => !usedTiles.has(index))
}
