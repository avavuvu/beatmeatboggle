import type { WordScore } from "./game/scoring"
import { pickToastWord } from "./game/toastWords"

export type Toast = {
    content: string[]
    type: "word" | "error"
}

class Toaster {
    toasts = $state<Toast[]>([])
    showToast = $state(false)

    addMessage = (content: Array<string>) => {
        this.toasts.push({
            content,
            type: "word",
        })
    }

    addError = (content: string) => {
        this.toasts.push({
            content: [content],
            type: "error",
        })
    }

    addWordToast = ({
        word,
        score,
        opponentName,
    }: {
        word: string
        score: WordScore
        opponentName: string
    }) => {
        const goodWord = pickToastWord(word)

        const content = [
            `${goodWord}! +${score.points}`,
            ...score.breakdown.map(
                ({ points, reason }) =>
                    `+${points}: ${(() => {
                        switch (reason) {
                            case "unique":
                                return "Unique word bonus"
                            case "opponent bonus":
                                return `'${opponentName} didn't find that' bonus`
                            case "dirty bonus":
                                return "Dirty word bonus"
                            case "hidden word bonus":
                                return "Hidden word bonus"
                            case "rare letter bonus":
                                return "Rare letter bonus"
                            case "length":
                                return `${word.length}-letter word`
                            default:
                                return ""
                        }
                    })()}`
            ),
        ]

        this.toasts.push({
            content,
            type: "word",
        })
    }
}

const toaster = new Toaster()
export default toaster
