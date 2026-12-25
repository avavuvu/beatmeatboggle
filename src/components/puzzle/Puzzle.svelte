<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import Board from "@/Board.svelte"
    import Input from "@/Input.svelte"
    import TileWord from "@/TileWord.svelte"
    import Toast from "@/Toast.svelte"
    import SiteLinks from "@/SiteLinks.svelte"
    import { backspace } from "@/icons/backspace.svelte"
    import { submit } from "@/icons/submit.svelte"
    import { rotate } from "@/icons/rotate.svelte"
    import { hint } from "@/icons/hint.svelte"
    import PuzzleLogo from "./PuzzleLogo.svelte"
    import RankMeter from "./RankMeter.svelte"
    import PuzzleWords from "./PuzzleWords.svelte"
    import PuzzleHints from "./PuzzleHints.svelte"
    import toaster from "$lib/Toaster.svelte"
    import { describeWordProblem } from "$lib/game/checkWord"
    import { pickToastWord } from "$lib/game/toastWords"
    import { getUsedTiles } from "$lib/board/grid"
    import { getTraceWord } from "$lib/board/trace"
    import {
        getHintGrid,
        getLengthGroups,
        getRankIndex,
        getScore,
        getWordScore,
        type Puzzle,
    } from "$lib/puzzle/puzzle"
    import {
        createInitialState,
        hasProgress,
        reducePuzzle,
        type Feedback,
        type PuzzleAction,
    } from "$lib/puzzle/puzzleGame"
    import { loadProgress, saveProgress } from "$lib/puzzle/storage"

    const { puzzle }: { puzzle: Puzzle } = $props()

    const SAVE_DELAY = 300

    let game = $state.raw(createInitialState())
    let hasLoaded = $state(false)
    let isBoardInView = $state(false)
    let isShowingHints = $state(false)
    let gameElement: HTMLElement | undefined = $state()
    let boardElement: HTMLElement | undefined = $state()

    const dispatch = (action: PuzzleAction) => {
        if (action.type === "tile" || action.type === "letter") {
            toaster.showToast = false
        }

        game = reducePuzzle(puzzle, game, action)
    }

    const currentWord = $derived(getTraceWord(puzzle.grid, game.trace))
    const score = $derived(getScore(puzzle, game.foundTargets))
    const rankIndex = $derived(getRankIndex(puzzle, score))
    const foundTargets = $derived(game.foundTargets)
    const usedTiles = $derived(
        getUsedTiles(
            puzzle.grid,
            puzzle.targets.filter((word) => !foundTargets.includes(word))
        )
    )
    const groups = $derived(getLengthGroups(puzzle, game))
    const hintGrid = $derived(getHintGrid(puzzle, game))

    const showFeedback = (feedback: Feedback) => {
        switch (feedback.type) {
            case "target":
                toaster.addWordToast({
                    word: feedback.word,
                    score: getWordScore(puzzle, feedback.word),
                    opponentName: "",
                })
                return
            case "bonus":
                toaster.addMessage([`${pickToastWord(feedback.word)}!`])
                return
            case "dirty":
                toaster.addMessage([`${pickToastWord(feedback.word)}!`, "Dirty word bonus"])
                return
            case "repeat":
                toaster.addError(describeWordProblem({ word: feedback.word, problem: "already found" }))
                return
            case "short":
                toaster.addError(describeWordProblem({ word: feedback.word, problem: "too short" }))
                return
            case "unknown":
                toaster.addError(describeWordProblem({ word: feedback.word, problem: "not in word list" }))
                return
        }
    }

    const scrollToGame = (event: MouseEvent) => {
        event.preventDefault()
        gameElement?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    let shownFeedbackCount = 0

    $effect(() => {
        if (game.feedback && game.feedbackCount !== shownFeedbackCount) {
            shownFeedbackCount = game.feedbackCount
            showFeedback(game.feedback)
        }
    })

    $effect(() => {
        if (!hasLoaded) {
            return
        }

        const progress = {
            foundTargets: game.foundTargets,
            foundBonus: game.foundBonus,
            foundDirty: game.foundDirty,
        }

        const timeout = setTimeout(() => {
            if (hasProgress(progress)) {
                saveProgress(puzzle.id, progress)
            }
        }, SAVE_DELAY)

        return () => clearTimeout(timeout)
    })

    $effect(() => {
        if (!boardElement) {
            return
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                isBoardInView = entry.isIntersecting
            },
            { threshold: 0.5 }
        )
        observer.observe(boardElement)

        return () => observer.disconnect()
    })

    onMount(() => {
        const saved = loadProgress(puzzle.id)
        if (saved) {
            dispatch({ type: "restore", progress: saved })
        }

        hasLoaded = true
    })

    onDestroy(() => {
        toaster.showToast = false
    })
</script>

<article class="puzzle">
    <section class="above page">
        <h1 class="logo">
            <span class="sr-only">Puzzle</span>
            <PuzzleLogo canAnimate />
        </h1>

        <div class="intro">
            <div class="choice-bar">
                <a href="#game" onclick={scrollToGame}>Play</a>
                <a href="/">Beat Me at Boggle</a>
            </div>
        </div>
    </section>

    <section id="game" class="game-container" bind:this={gameElement} aria-label="Puzzle">
        <div class="game-grid">
            <div class="board edge" bind:this={boardElement}>
                <Board
                    canAnimate={false}
                    grid={puzzle.grid}
                    path={game.trace.path}
                    isInteractive={true}
                    ontile={(index) => dispatch({ type: "tile", index })}
                    onslideend={() => dispatch({ type: "submit" })}
                    turns={game.turns}
                    {usedTiles}
                />
            </div>

            <div class="rank edge">
                <RankMeter ranks={puzzle.ranks} {score} {rankIndex} />

                <div class="current-word">
                    {#if currentWord}
                        <TileWord
                            word={currentWord}
                            tileDelay={0}
                            maximumTileSize="var(--current-word-tile-size)"
                            isPlayful={false}
                        />
                    {/if}
                    <div class="gutter">
                        <Toast />
                    </div>
                </div>
            </div>

            <div class="count edge">
                <p>{game.foundTargets.length}/{puzzle.targets.length}</p>
            </div>

            <div class="words edge">
                <div class="found">
                    {#if isShowingHints}
                        <PuzzleHints grid={hintGrid} />
                    {:else}
                        <PuzzleWords {groups} />
                    {/if}
                </div>
            </div>

            <div class="controls edge">
                <button
                    type="button"
                    class="control control-hint edge"
                    aria-label="Hints"
                    aria-pressed={isShowingHints}
                    onclick={() => (isShowingHints = !isShowingHints)}
                >
                    <div class="control-icon">{@render hint()}</div>
                </button>
                <button
                    type="button"
                    class="control control-rotate edge"
                    aria-label="Rotate board"
                    onclick={() => dispatch({ type: "rotate", turns: 1 })}
                >
                    <div class="control-icon">{@render rotate()}</div>
                </button>
                <button
                    type="button"
                    class="control control-submit edge"
                    aria-label="Submit word"
                    onclick={() => dispatch({ type: "submit" })}
                >
                    <div class="control-icon">{@render submit()}</div>
                </button>
                <button
                    type="button"
                    class="control control-backspace edge"
                    aria-label="Backspace"
                    onclick={() => dispatch({ type: "backspace" })}
                >
                    <div class="control-icon">{@render backspace()}</div>
                </button>
            </div>
        </div>
    </section>
</article>

<footer class="below page">
    <SiteLinks />
</footer>

<Input
    isEnabled={isBoardInView}
    ondispatch={dispatch}
    onrotate={(turns) => dispatch({ type: "rotate", turns })}
/>

<style>
    :global(html:has(.puzzle)) {
        scroll-snap-type: y mandatory;
    }

    :global(body:has(.puzzle)) {
        --puzzle-ink: #4a4f5b;
        --puzzle-paper: #fffbf7;

        --color-surface: var(--puzzle-paper);
        --color-foreground: var(--puzzle-ink);
        --color-border: var(--puzzle-ink);
        --color-muted: gray;
        --color-board: var(--puzzle-ink);
        --color-tile-letter: var(--puzzle-paper);
        --focus-ring-color: var(--puzzle-ink);
    }

    :global(body[data-theme="dark"]:has(.puzzle)) {
        --color-surface: var(--puzzle-ink);
        --color-foreground: var(--puzzle-paper);
        --color-border: color-mix(in srgb, var(--puzzle-paper) 45%, var(--puzzle-ink));
        --color-muted: color-mix(in srgb, var(--puzzle-paper) 30%, var(--puzzle-ink));
        --color-board: color-mix(in srgb, var(--puzzle-paper) 18%, var(--puzzle-ink));
        --color-tile-letter: var(--puzzle-paper);
        --focus-ring-color: var(--puzzle-paper);
    }

    .above {
        --page-margin: 0;
        --page-width: 56rem;

        scroll-snap-align: start;
        padding-block: var(--space-6) var(--space-7);
    }

    .logo {
        inline-size: min(100%, 24rem);
        margin-inline: auto;
        margin-block-end: var(--space-6);
    }

    .intro {
        border: var(--border-width) solid var(--color-border);
    }

    .intro,
    .below {
        opacity: 0;
        animation: appear 1s forwards;
    }

    .below {
        --page-margin: 0;
        --page-width: 56rem;

        scroll-snap-align: end;
        padding-block: var(--space-4);
    }

    @keyframes appear {
        to {
            opacity: 1;
        }
    }

    .game-container {
        --cols: 7;
        --rows: 4;
        --pad: var(--space-8);

        scroll-snap-align: start;
        display: grid;
        place-items: center;
        block-size: 100dvh;
        padding: var(--pad);
        touch-action: manipulation;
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
        grid-template-areas:
            "board board board board rank rank count"
            "board board board board words words words"
            "board board board board words words words"
            "board board board board controls controls controls";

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
        grid-area: board;
        overflow: hidden;
    }

    .rank {
        grid-area: rank;
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        min-block-size: 0;
        padding: var(--space-2);
    }

    .count {
        grid-area: count;
        display: grid;
        place-items: center;
        font-variant-numeric: tabular-nums;
    }

    .current-word {
        --current-word-tile-size: min(100cqh, var(--space-8));

        display: flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        min-block-size: 0;
        container-type: size;
    }

    .words {
        grid-area: words;
        position: relative;
        min-block-size: 0;
    }

    .found {
        block-size: 100%;
        overflow-y: auto;
    }

    .gutter {
        inset: 0;
        pointer-events: none;

        & > :global(.toast) {
            pointer-events: auto;
        }
    }

    .controls {
        grid-area: controls;
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        grid-template-areas: "hint rotate submit backspace";
        min-block-size: 0;
        background-color: var(--color-surface);
        touch-action: manipulation;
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

    .control-hint {
        grid-area: hint;

        &[aria-pressed="true"] {
            background-color: var(--color-foreground);

            & :global(svg) {
                --color-foreground: var(--color-surface);
            }
        }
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

    @media (width <= 37.5rem) {
        .game-container {
            --cols: 4;
            --rows: 7;
            --pad: 0px;

            align-content: start;
        }

        .game-grid {
            grid-template-areas:
                "rank rank rank count"
                "board board board board"
                "board board board board"
                "board board board board"
                "board board board board"
                "words words controls controls"
                "words words controls controls";
        }

        .controls {
            grid-template-columns: 1fr 1fr;
            grid-template-rows: 1fr 1fr;
            grid-template-areas:
                "hint rotate"
                "submit backspace";
        }
    }
</style>
