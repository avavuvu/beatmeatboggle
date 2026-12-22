<script lang="ts">
    import { createGameSession } from "$lib/game/gameSession"
    import type { ResolvedBoard } from "$lib/board/settings"
    import GameManager from "$lib/game/GameManager.svelte"
    import { onMount, onDestroy } from "svelte"
    import type { PlayerState } from "$lib/constants"
    import { browser } from "$app/environment"
    import { loadGameState } from "$lib/session"
    import Board from "./Board.svelte"
    import Input from "./Input.svelte"
    import Logo from "./Logo.svelte"
    import Reveal from "./Reveal.svelte"
    import Toast from "./Toast.svelte"
    import toaster from "$lib/Toaster.svelte"
    import Definition from "./Definition.svelte"
    import { pause } from "./icons/pause.svelte"
    import { backspace } from "./icons/backspace.svelte"
    import { submit } from "./icons/submit.svelte"
    import Challenge from "./Challenge.svelte"
    import HardModeOffer from "./HardModeOffer.svelte"
    import {
        acceptHardModeOffer,
        dismissHardModeOffer,
        fetchHardModeOffer,
    } from "$lib/game/hardModeOffer"
    import type { RecentRecord } from "$lib/constants"
    import WrappedOffer from "./wrapped/WrappedOffer.svelte"
    import {
        dismissWrappedOffer,
        fetchWrappedOffer,
        type WrappedOfferData,
    } from "$lib/wrapped/offer"
    import { goto } from "$app/navigation"
    import { restoreSavedPlay } from "$lib/game/restorePlay"
    import type { SavedGameState } from "$lib/session"
    import { challengeManager } from "$lib/challenge/challenge.svelte"
    import definitionManager from "$lib/DefinitionManager.svelte"
    import { findPath } from "$lib/board/grid"

    const {
        dateKey,
        board,
        playerStatus,
        opponentWords,
        opponentName = "Ava",
        challengedBy = null,
        isArchive = false,
    }: {
        dateKey: string
        board: ResolvedBoard
        playerStatus: PlayerState
        opponentWords: string[] | null
        opponentName?: string
        challengedBy?: string | null
        isArchive?: boolean
    } = $props()

    // svelte-ignore state_referenced_locally
    const session = createGameSession({
        dateKey,
        playerState: playerStatus,
        board,
        opponentWords,
        opponentName,
        challengedBy,
        isArchive,
    })
    const game = new GameManager(session)

    let hardModeOffer = $state<RecentRecord | null>(null)
    let showHardModeOffer = $state(false)
    let wrappedOffer = $state<WrappedOfferData | null>(null)
    let showWrappedOffer = $state(false)
    const offerOpen = $derived(showHardModeOffer || showWrappedOffer)

    let selectedWord = $state<string | null>(null)

    const highlightPath = $derived(
        selectedWord ? findPath(session.board, selectedWord) : null
    )

    const timeDisplay = $derived.by(() => {
        const minutes = Math.floor(game.secondsLeft / 60)
        const seconds = game.secondsLeft % 60

        if (game.secondsLeft < 60) {
            return String(seconds).padStart(2, "0")
        }

        return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    })

    let canAnimate = $state(false)

    let introDelay = 3200
    let hasStartedOnce = false
    let destroyed = false
    let introTimer: ReturnType<typeof setTimeout> | undefined
    let restoring: Promise<SavedGameState | null> = Promise.resolve(null)

    const showRestored = () => {
        clearTimeout(introTimer)
        introTimer = undefined
        game.load()
    }

    const startOrResumeTimer = () => {
        if (!hasStartedOnce) {
            hasStartedOnce = true

            if (loadGameState(session.saveKey)) {
                introDelay = 0
                canAnimate = false
            } else {
                canAnimate = true
            }

            game.dispatch({ type: "hold", status: "loading" })
            introTimer = setTimeout(async () => {
                introTimer = undefined
                const restored = await restoring
                if (destroyed) return
                if (restored) {
                    showRestored()
                    return
                }
                if (document.hidden) {
                    game.dispatch({ type: "hold", status: "backgrounded" })
                    return
                }
                game.dispatch({ type: "start" })
            }, introDelay)
        } else {
            game.dispatch({ type: "resume" })
        }
    }

    const attemptAutoResume = () => {
        if (game.gameState === "gameOver" || game.gameState === "paused") return
        if (offerOpen) return

        startOrResumeTimer()
    }

    const handleVisibilityChange = () => {
        if (document.hidden) {
            game.dispatch({ type: "suspend" })
        } else {
            attemptAutoResume()
        }
    }

    const holdForOffer = () => {
        if (game.gameState !== "loading" && game.gameState !== "backgrounded")
            return false
        if (game.secondsLeft !== session.board.time) return false

        clearTimeout(introTimer)
        introTimer = undefined
        if (game.gameState === "loading") {
            hasStartedOnce = false
            game.dispatch({ type: "hold", status: "backgrounded" })
        }

        return true
    }

    const showOfferIfNotStarted = ([wrapped, record]: [
        WrappedOfferData | null,
        RecentRecord | null,
    ]) => {
        if (!wrapped && !record) return
        if (!holdForOffer()) return

        if (wrapped) {
            wrappedOffer = wrapped
            showWrappedOffer = true
        } else {
            hardModeOffer = record
            showHardModeOffer = true
        }
    }

    const answerWrappedOffer = (view: boolean) => {
        if (view) {
            goto("/wrapped")
            return
        }

        dismissWrappedOffer(session.dateKey)
        showWrappedOffer = false
        if (!document.hidden) {
            attemptAutoResume()
        }
    }

    const answerHardModeOffer = (enable: boolean) => {
        if (enable) {
            acceptHardModeOffer()
            game.dispatch({ type: "enable-hard-mode" })
        } else {
            dismissHardModeOffer(session.dateKey)
        }

        showHardModeOffer = false
        if (!document.hidden) {
            attemptAutoResume()
        }
    }

    const toggleTimer = () => {
        if (offerOpen) return

        if (game.gameState === "playing") {
            game.dispatch({ type: "pause" })
        } else if (game.isPaused) {
            startOrResumeTimer()
        }
    }

    onMount(() => {
        // start blurred/suspended until the tab is actually focused
        if (game.gameState !== "gameOver") {
            game.dispatch({ type: "hold", status: "backgrounded" })
        }

        if (session.playerState === "player" && !session.challengedBy) {
            restoring = restoreSavedPlay(session.dateKey)
        }

        restoring
            .then((restored) => {
                if (destroyed) return [null, null] as [null, null]
                if (restored) {
                    if (game.gameState === "loading" || game.gameState === "backgrounded") {
                        showRestored()
                    }
                    return [null, null] as [null, null]
                }
                return Promise.all([
                    fetchWrappedOffer(session),
                    fetchHardModeOffer(session),
                ])
            })
            .then((offers) => {
                if (!destroyed) showOfferIfNotStarted(offers)
            })

        document.addEventListener("visibilitychange", handleVisibilityChange)

        if (!document.hidden) {
            attemptAutoResume()
        }
    })

    onDestroy(() => {
        destroyed = true
        if (browser) {
            document.removeEventListener(
                "visibilitychange",
                handleVisibilityChange
            )
        }
        clearTimeout(introTimer)
        challengeManager.showChallenge = false
        definitionManager.clearWord()
        game.stopTimer()
        toaster.showToast = false
    })
</script>

<div
    class:game-over={game.gameState === "gameOver"}
    class="game-container text-foreground"
>
    <div class="game-grid">
        <div
            class:really-urgent={game.secondsLeft <= 10}
            class:urgent={game.secondsLeft < 60}
            class="timer edge"
        >
            <button
                type="button"
                class="timer-button"
                onclick={toggleTimer}
                aria-label={game.gameState === "playing"
                    ? "Pause timer"
                    : "Resume timer"}
            >
                {#if game.gameState === "paused"}
                    <div class="h-16 w-16">
                        {@render pause()}
                    </div>
                {:else}
                    {timeDisplay}
                {/if}
            </button>
        </div>
        <div class="board edge">
            <Board
                {canAnimate}
                grid={session.board}
                path={game.path}
                isInteractive={game.isPlayingGame}
                isGameOver={game.gameState === "gameOver"}
                isPaused={game.isPaused}
                ontile={(index) => game.dispatch({ type: "tile", index })}
                onslideend={() => game.dispatch({ type: "submit" })}
                {highlightPath}
            />
        </div>
        <div
            class="words -z-20 pointer-events-none flex flex-col
        "
        >
            <div class="h-12 p-2 shrink-0">
                {game.currentWord.toUpperCase()}
            </div>

            <ul
                class="p-2 flex flex-wrap gap-2 overflow-y-scroll flex-1 min-h-0"
            >
                {#each game.foundWords as word}
                    <li>
                        {word}
                    </li>
                {/each}
            </ul>
        </div>

        <div class="gutter edge -z-10">
            <Toast />
        </div>
        <h1 class="banner block edge">
            <a href="/">
                <span class="sr-only">Play Beat Me at Boggle</span>
                <Logo />
            </a>
        </h1>
        {#if showWrappedOffer && wrappedOffer}
            <div class="offer edge">
                <WrappedOffer offer={wrappedOffer} onanswer={answerWrappedOffer} />
            </div>
        {/if}
        {#if showHardModeOffer && hardModeOffer}
            <div class="offer edge">
                <HardModeOffer
                    record={hardModeOffer}
                    onanswer={answerHardModeOffer}
                />
            </div>
        {/if}
        {#if game.gameState === "gameOver"}
            <div class="reveal">
                <Reveal {game} bind:selectedWord />
            </div>
            {#if definitionManager.currentDefinition}
                <div class="definition edge">
                    <Definition />
                </div>
            {/if}
            {#if challengeManager.showChallenge}
                <div class="challenge edge">
                    <Challenge {game} />
                </div>
            {/if}
        {/if}
        <div
            class="backspace edge touch-manipulation bg-surface"
            style={game.isPlayingGame ? "display: unset;" : "display: none;"}
        >
            <button
                onclick={() => game.dispatch({ type: "backspace" })}
                aria-label="backspace"
                class="w-full h-full cursor-pointer flex items-center justify-center"
            >
                <div class="w-[90%] h-[90%]">
                    {@render backspace()}
                </div>
            </button>
        </div>
        <div
            class="submit edge touch-manipulation bg-surface"
            style={game.isPlayingGame ? "display: unset;" : "display: none;"}
        >
            <button
                class="w-full h-full cursor-pointer flex items-center justify-center"
                aria-label="submit"
                onclick={() => game.dispatch({ type: "submit" })}
            >
                <div class="w-[90%] h-[90%]">
                    {@render submit()}
                </div>
            </button>
        </div>
    </div>
</div>

<Input isEnabled={game.isPlayingGame} ondispatch={game.dispatch} />

<style>
    .game-container {
        --cols: 7;
        --rows: 4;
        max-height: 100dvh;
        aspect-ratio: var(--cols) / var(--rows);
        padding: 4rem;
        margin: 0 auto;
    }

    .edge {
        border: 1px solid var(--color-border);
    }

    .game-grid {
        border: 1px solid var(--color-border);
        display: grid;
        height: 100%;
        aspect-ratio: var(--cols) / var(--rows);

        grid-template-columns: repeat(var(--cols), 1fr);
        grid-template-rows: repeat(var(--rows), 1fr);
        gap: 0px 0px;
    }
    .board {
        grid-area: 1 / 2 / 5 / 6;
        overflow: hidden;
    }
    .challenge,
    .definition,
    .offer {
        grid-area: 1 / 2 / 5 / 6;
        z-index: 10;
    }
    .banner {
        grid-area: 1 / 1 / 5 / 2;
    }

    @media (min-width: 601px) {
        .banner {
            position: relative;
            container-type: size;
            overflow: hidden;
        }

        .banner a {
            position: absolute;
            top: 50%;
            left: 50%;
            width: calc(100cqh - 2rem);
            height: calc(100cqw - 1rem);
            translate: -50% -50%;
            rotate: -90deg;
        }

        .banner :global(svg) {
            max-width: none;
        }
    }
    .timer {
        grid-area: 1 / 6 / 2 / 8;
    }
    .words {
        grid-area: 2 / 6 / 4 / 8;
    }
    .gutter {
        grid-area: 2 / 6 / 4 / 8;
    }
    .submit {
        grid-area: 4 / 6 / 5 / 7;
    }
    .backspace {
        grid-area: 4 / 7 / 5 / 8;
    }
    .reveal {
        grid-area: 1 / 6 / 5 / 8;
    }

    /* MOBILE */
    @media (max-width: 600px) {
        .game-container {
            --cols: 4;
            --rows: 7;
            /* height: 100dvh; */

            aspect-ratio: var(--cols) / var(--rows);
            padding: 0;
        }

        .game-grid {
            display: grid;
            aspect-ratio: var(--cols) / var(--rows);
            grid-template-columns: repeat(var(--cols), 1fr);
            grid-template-rows: repeat(var(--rows), 1fr);
            transition: grid-template-rows 0.2s;
            gap: 0px 0px;
            grid-template-areas:
                "banner banner banner timer"
                "board board board board"
                "board board board board"
                "board board board board"
                "board board board board"
                "gutter gutter gutter gutter"
                "gutter gutter gutter gutter";
        }
        .words {
            grid-area: 6 / 1 / 8 / 3;
        }
        .submit {
            grid-area: 7 / 3 / 8 / 4;
        }
        .backspace {
            grid-area: 7 / 4 / 8 / 5;
        }
        .timer {
            grid-area: timer;
        }
        .board,
        .offer {
            grid-area: board;
        }
        .gutter {
            grid-area: gutter;
        }
        .banner {
            grid-area: banner;
        }

        .game-container.game-over .board {
            grid-area: 2 / 1 / 4 / 5;
        }

        .game-container.game-over .gutter {
            display: none;
        }
        .game-container.game-over .reveal {
            grid-area: 4 / 1 / 8 / 5;
        }
        .game-container.game-over .definition,
        .game-container.game-over .challenge {
            grid-area: 2 / 1 / 5 / 5;
            z-index: 10;
        }
        .game-container.game-over .challenge {
            grid-area: 2 / 1 / 5 / 5;
            z-index: 10;
        }
    }

    .timer {
        font-size: 1.5rem;
        font-variant-numeric: tabular-nums;
        font-weight: bold;
        display: flex;
        justify-content: center;
        align-items: center;
    }

    .timer-button {
        all: unset;
        width: 100%;
        height: 100%;
        display: flex;
        justify-content: center;
        align-items: center;
        cursor: pointer;
    }

    .urgent {
        font-size: 3rem;
    }

    .really-urgent {
        font-size: 3rem;
        color: var(--color-surface);
        background-color: var(--color-foreground);
    }
</style>
