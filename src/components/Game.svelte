<script lang="ts">
    import { createGameSession, loadSavedPlay } from "$lib/game/gameSession"
    import type { ResolvedBoard } from "$lib/board/settings"
    import GameManager from "$lib/game/GameManager.svelte"
    import { onMount, onDestroy } from "svelte"
    import type { PlayerState } from "$lib/constants"
    import { browser } from "$app/environment"
    import Board from "./Board.svelte"
    import Input from "./Input.svelte"
    import Logo from "./Logo.svelte"
    import Reveal from "./Reveal.svelte"
    import Toast from "./Toast.svelte"
    import TileWord from "./TileWord.svelte"
    import toaster from "$lib/Toaster.svelte"
    import Definition from "./Definition.svelte"
    import { pause } from "./icons/pause.svelte"
    import { backspace } from "./icons/backspace.svelte"
    import { submit } from "./icons/submit.svelte"
    import { rotate } from "./icons/rotate.svelte"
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
    let turns = $state(0)
    let wordList: HTMLUListElement | undefined = $state()

    const isShowingControls = $derived(game.isPlayingGame || game.gameState === "paused")

    const rotateBoard = (direction: number) => {
        turns += direction
    }

    $effect(() => {
        if (game.foundWords.length > 0 && wordList) {
            wordList.scrollTop = wordList.scrollHeight
        }
    })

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

            if (loadSavedPlay(session)) {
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
    class="game-container"
>
    <div class="game-grid">
        <div
            class:really-urgent={game.secondsLeft <= 10}
            class:urgent={game.secondsLeft < 60}
            class="timer edge"
        >
            {timeDisplay}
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
                {turns}
            />
        </div>
        <div class="words">
            <div class="current-word">
                {#if game.currentWord}
                    <TileWord
                        word={game.currentWord}
                        tileDelay={0}
                        maximumTileSize="var(--current-word-tile-size)"
                        isCentred={false}
                        isPlayful={false}
                    />
                {/if}
            </div>

            <ul bind:this={wordList} class="found-words">
                {#each game.foundWords as word}
                    <li>
                        {word.toLowerCase()}
                    </li>
                {/each}
            </ul>
        </div>

        <div class="gutter edge">
            <Toast />
        </div>
        <h1 class="banner edge">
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
            <div class="reveal edge">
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
            class="controls edge"
            class:paused={game.isPaused}
            style:display={isShowingControls ? null : "none"}
        >
            <button
                class="control control-pause edge"
                aria-label={game.isPaused ? "Resume timer" : "Pause timer"}
                aria-pressed={game.isPaused}
                onclick={toggleTimer}
            >
                <div class="control-icon">
                    {@render pause()}
                </div>
            </button>
            <button
                class="control control-rotate edge"
                aria-label="Rotate board"
                onclick={() => rotateBoard(1)}
            >
                <div class="control-icon">
                    {@render rotate()}
                </div>
            </button>
            <button
                class="control control-submit edge"
                aria-label="submit"
                onclick={() => game.dispatch({ type: "submit" })}
            >
                <div class="control-icon">
                    {@render submit()}
                </div>
            </button>
            <button
                class="control control-backspace edge"
                aria-label="backspace"
                onclick={() => game.dispatch({ type: "backspace" })}
            >
                <div class="control-icon">
                    {@render backspace()}
                </div>
            </button>
        </div>
    </div>
</div>

<Input isEnabled={game.isPlayingGame} ondispatch={game.dispatch} onrotate={rotateBoard} />

<style>
    .game-container {
        --cols: 7;
        --rows: 4;
        --pad: var(--space-8);
        display: grid;
        place-items: center;
        block-size: 100dvh;
        padding: var(--pad);
    }

    .edge {
        position: relative;

        &::after {
            content: "";
            position: absolute;
            inset: 0;
            border-block-start: 2px solid var(--color-border);
            border-inline-start: 2px solid var(--color-border);
            pointer-events: none;
        }
    }

    .game-grid {
        position: relative;
        display: grid;
        inline-size: min(
            calc(100vw - 2 * var(--pad)),
            calc((100dvh - 2 * var(--pad)) * var(--cols) / var(--rows))
        );
        block-size: min(
            calc(100dvh - 2 * var(--pad)),
            calc((100vw - 2 * var(--pad)) * var(--rows) / var(--cols))
        );
        grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
        grid-template-rows: repeat(var(--rows), minmax(0, 1fr));

        &::after {
            content: "";
            position: absolute;
            inset: 0;
            z-index: var(--z-dropdown);
            border: 2px solid var(--color-border);
            pointer-events: none;
        }
    }

    .board {
        grid-area: 1 / 2 / 5 / 6;
        overflow: hidden;
    }

    .definition,
    .offer {
        grid-area: 1 / 2 / 5 / 6;
        z-index: var(--z-raised);
    }

    .challenge {
        grid-area: 1 / 2 / 5 / 8;
        z-index: var(--z-raised);
    }

    .banner {
        grid-area: 1 / 1 / 5 / 2;
    }

    @media (width > 37.5rem) {
        .banner {
            position: relative;
            container-type: size;
            overflow: hidden;

            & a {
                position: absolute;
                inset-block-start: 50%;
                inset-inline-start: 50%;
                inline-size: calc(100cqh - var(--space-6));
                block-size: calc(100cqw - var(--space-4));
                translate: -50% -50%;
                rotate: -90deg;
            }

            & :global(svg) {
                max-inline-size: none;
            }
        }
    }

    .timer {
        grid-area: 1 / 6 / 2 / 8;
        display: flex;
        justify-content: center;
        align-items: center;
        font-size: var(--text-xl);
        font-variant-numeric: tabular-nums;
        font-weight: bold;
    }

    .urgent {
        font-size: var(--text-3xl);
    }

    .really-urgent {
        font-size: var(--text-3xl);
        background-color: var(--color-foreground);
        color: var(--color-surface);
    }

    .words {
        z-index: -20;
        display: flex;
        flex-direction: column;
        grid-area: 2 / 6 / 4 / 8;
        pointer-events: none;
    }

    .current-word {
        --current-word-tile-size: 2rem;

        display: flex;
        flex-shrink: 0;
        align-items: center;
        block-size: var(--space-7);
        padding: var(--space-2);
    }

    .found-words {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        align-content: flex-start;
        gap: var(--space-2);
        min-block-size: 0;
        overflow: hidden;
        padding: var(--space-2);
    }

    .gutter {
        z-index: -10;
        grid-area: 2 / 6 / 4 / 8;
        overflow: hidden;
    }

    .controls {
        touch-action: manipulation;
        background-color: var(--color-surface);
        grid-area: 4 / 6 / 5 / 8;
        display: grid;
        min-block-size: 0;
        grid-template-columns: repeat(4, 1fr);
        grid-template-rows: 1fr;
        grid-template-areas: "pause rotate submit backspace";

        &.paused .control:not(.control-pause) {
            visibility: hidden;
        }
    }

    .control {
        display: flex;
        align-items: center;
        justify-content: center;
        min-block-size: 0;
        container-type: size;
    }

    .control-icon {
        inline-size: min(80cqw, 60cqh);
        block-size: min(80cqw, 60cqh);

        & :global(svg) {
            inline-size: 100%;
            block-size: 100%;
        }
    }

    .control-pause {
        grid-area: pause;
    }

    .control-rotate {
        grid-area: rotate;
    }

    .control-submit {
        grid-area: submit;
    }

    .control-backspace {
        grid-area: backspace;
    }

    .reveal {
        grid-area: 1 / 6 / 5 / 8;
        position: relative;
        z-index: 1;
        min-block-size: 0;
        overflow: hidden;
    }

    @media (width <= 37.5rem) {
        .game-container {
            --cols: 4;
            --rows: 7;
            --pad: 0px;
            align-content: start;
        }

        .game-grid {
            transition: grid-template-rows var(--duration);
            grid-template-areas:
                "banner banner banner timer"
                "board board board board"
                "board board board board"
                "board board board board"
                "board board board board"
                "gutter gutter controls controls"
                "gutter gutter controls controls";
        }

        .words {
            grid-area: 6 / 1 / 8 / 3;
        }

        .current-word {
            --current-word-tile-size: 1.375rem;
        }

        .controls {
            grid-area: controls;
            grid-template-columns: 1fr 1fr;
            grid-template-rows: 1fr 1fr;
            grid-template-areas:
                "pause rotate"
                "submit backspace";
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

        .game-container.game-over {
            & .board {
                grid-area: 2 / 1 / 4 / 5;
            }

            & .gutter {
                display: none;
            }

            & .reveal {
                grid-area: 4 / 1 / 8 / 5;
            }

            & .definition {
                grid-area: 2 / 1 / 5 / 5;
                z-index: var(--z-raised);
            }

            & .challenge {
                grid-area: 2 / 1 / 8 / 5;
                z-index: var(--z-raised);
            }
        }
    }
</style>
