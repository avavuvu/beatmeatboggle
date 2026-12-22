import type { RecentRecord } from "../constants"
import { scoreOpponent, scorePlayer } from "../game/scoring"

export type RecordGame = {
    dateKey: string
    words: string[]
    fairFight: boolean
    avasWords: string[]
    seedWord: string | null
}

export const tallyRecord = (games: RecordGame[]): RecentRecord => ({
    attempts: games.length,
    wins: games.filter((game) => {
        const match = {
            opponentWords: game.avasWords,
            fairFight: game.fairFight,
            seedWord: game.seedWord,
            boardDate: game.dateKey,
        }
        return (
            scorePlayer({ words: game.words, match }) >
            scoreOpponent({ playerWords: game.words, match })
        )
    }).length,
})
