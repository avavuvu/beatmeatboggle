import type { GameSession } from "./gameSession"
import { scoreOpponent, scorePlayer } from "./scoring"
import { minWordLength } from "./checkWord"

export const reveal = ({
    session,
    foundWords,
    isHardMode,
}: {
    session: GameSession
    foundWords: ReadonlyArray<string>
    isHardMode: boolean
}) => {
    const { match, opponentName, totalPossibleWords } = session
    const minLength = minWordLength(isHardMode)
    const hasOpponent = match.opponentWords !== null
    const opponentWords = match.opponentWords ?? []
    const foundByYou = new Set(foundWords)
    const foundByOpponent = new Set(opponentWords)

    const you = scorePlayer({ words: foundWords, match })
    const opponent = scoreOpponent({ playerWords: foundWords, match })

    return {
        opponentName,
        scores: { you, opponent },
        didWin: hasOpponent ? you > opponent : null,
        opponentWords: opponentWords.toSorted(),
        playerWords: foundWords.toSorted(),
        missedWords: totalPossibleWords
            .filter(
                (word) =>
                    word.length >= minLength &&
                    !foundByYou.has(word) &&
                    !foundByOpponent.has(word)
            )
            .toSorted((a, b) => b.length - a.length || a.localeCompare(b)),
        foundByYou,
        uniqueToYou: new Set(
            hasOpponent
                ? foundWords.filter((word) => !foundByOpponent.has(word))
                : []
        ),
    }
}
