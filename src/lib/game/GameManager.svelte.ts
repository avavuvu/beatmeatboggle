import toaster from "../Toaster.svelte"
import { scoreWord } from "./scoring"
import { describeWordProblem } from "./checkWord"
import { getTraceWord } from "../board/trace"
import { saveGameState } from "$lib/session"
import { getStoredAccount, hasSignedInCookie } from "$lib/account"
import { getSavedCountry, saveCountry } from "$lib/patreonPrice"
import { loadSavedPlay, type GameSession } from "./gameSession"
import {
    createInitialState,
    createSavedGame,
    isPaused,
    reduce,
    type Action,
    type Effect,
    type Rules,
    type TimedState,
} from "./timedGame"

class GameManager {
    session: GameSession

    #rules: Rules
    #state: TimedState = $state.raw(createInitialState(0))
    #averageGameScore: number | undefined = $state()
    #hardModeAverage = $state(false)
    #country: string | null = $state(getSavedCountry())
    #timerHandle: ReturnType<typeof setInterval> | undefined = undefined

    constructor(session: GameSession) {
        this.session = session
        this.#rules = {
            grid: session.board,
            words: session.totalPossibleWords,
        }
        this.#state = createInitialState(session.board.time, session.startsInHardMode)
        this.load()
    }

    get gameState() {
        return this.#state.status
    }

    get foundWords() {
        return this.#state.found
    }

    get secondsLeft() {
        return this.#state.secondsLeft
    }

    get isHardMode() {
        return this.#state.isHardMode
    }

    get path() {
        return this.#state.trace.path
    }

    get currentWord() {
        return getTraceWord(this.session.board, this.#state.trace)
    }

    get isPaused() {
        return isPaused(this.#state)
    }

    get isPlayingGame() {
        return this.gameState === "playing"
    }

    get averageGameScore(): number | undefined {
        return this.#averageGameScore
    }

    get isHardModeAverage(): boolean {
        return this.#hardModeAverage
    }

    get country(): string | null {
        return this.#country
    }

    set averageGameScore(score: number) {
        this.#averageGameScore = score
        this.save()
    }

    enableHardMode = () => {
        this.session.match.fairFight = true
        this.dispatch({ type: "enable-hard-mode" })
    }

    dispatch = (action: Action) => {
        const { state, effects } = reduce(this.#rules, this.#state, action)
        this.#state = state

        for (const effect of effects) {
            this.#runEffect(effect)
        }
    }

    #runEffect = (effect: Effect) => {
        switch (effect.type) {
            case "accepted":
                toaster.addWordToast({
                    word: effect.word,
                    score: scoreWord({ word: effect.word, match: this.session.match }),
                    opponentName: this.session.opponentName,
                })
                break
            case "rejected":
                toaster.addError(describeWordProblem(effect))
                break
            case "hide-toast":
                toaster.showToast = false
                break
            case "start-timer":
                this.stopTimer()
                this.#timerHandle = setInterval(() => this.dispatch({ type: "tick" }), 1000)
                break
            case "stop-timer":
                this.stopTimer()
                break
            case "save":
                this.save()
                break
            case "finish":
                void this.#submitResult()
                break
        }
    }

    stopTimer = () => {
        clearInterval(this.#timerHandle)
    }

    #submitResult = async () => {
        if (this.session.playerState === "practice") {
            return
        }

        if (this.session.playerState === "ava") {
            await fetch("/api/avas-words", {
                method: "POST",
                body: JSON.stringify({
                    words: this.foundWords,
                    dateKey: this.session.dateKey,
                }),
                headers: {
                    authorization: localStorage.getItem("admin_token") ?? "",
                },
            })
            return
        }

        try {
            const response = await fetch("/api/player-words", {
                method: "POST",
                body: JSON.stringify({
                    words: this.foundWords,
                    dateKey: this.session.dateKey,
                    fairFight: this.session.match.fairFight,
                    hardMode: this.isHardMode,
                    playerId: this.session.playerId,
                    challengedBy: this.session.challengedBy,
                }),
            })

            if (!response.ok) {
                this.averageGameScore = 0
                return
            }

            const data: {
                average?: number
                hardModeAverage?: boolean
                country?: string | null
            } = await response.json()
            if (data.country) {
                this.#country = data.country
                saveCountry(data.country)
            }
            this.#hardModeAverage = data.hardModeAverage === true
            this.averageGameScore = data.average ?? 0
        } catch {
            this.averageGameScore = 0
        }
    }

    #shouldPersist = () =>
        this.session.playerState === "player" ||
        this.session.playerState === "practice"

    save = () => {
        if (!this.#shouldPersist()) {
            return
        }

        saveGameState(
            this.session.saveKey,
            createSavedGame(this.#state, {
                average: this.#averageGameScore,
                hardModeAverage: this.#hardModeAverage,
                isCached: Boolean(getStoredAccount() || hasSignedInCookie()),
            })
        )
    }

    load = () => {
        if (!this.#shouldPersist()) {
            return false
        }

        const saved = loadSavedPlay(this.session)
        if (!saved) {
            return false
        }

        this.dispatch({ type: "restore", saved })

        if (saved.hardMode) {
            this.session.match.fairFight = true
        }

        if (saved.average !== undefined) {
            this.#averageGameScore = saved.average
            this.#hardModeAverage = saved.hardModeAverage === true
        }

        return true
    }
}

export default GameManager
