<script lang="ts">
    import { browser } from "$app/environment"
    import Board from "@/Board.svelte"
    import Input from "@/Input.svelte"
    import TileWord from "@/TileWord.svelte"
    import SiteLinks from "@/SiteLinks.svelte"
    import { backspace } from "@/icons/backspace.svelte"
    import { submit } from "@/icons/submit.svelte"
    import { rotate } from "@/icons/rotate.svelte"
    import PuzzleLogo from "./PuzzleLogo.svelte"
    import PercentMeter from "./PercentMeter.svelte"
    import PuzzleClues from "./PuzzleClues.svelte"
    import PuzzleComplete from "./PuzzleComplete.svelte"
    import HintWarning from "./HintWarning.svelte"
    import PuzzleToast, { type PuzzleToastItem } from "./PuzzleToast.svelte"
    import { getUsedTiles } from "$lib/board/grid"
    import { getTraceWord } from "$lib/board/trace"
    import {
        getBonusCount,
        getHintGrid,
        getNextBonusGoal,
        getPercent,
        hasUsedHints,
        isPuzzleComplete,
        type Puzzle,
    } from "$lib/puzzle/puzzle"
    import {
        createInitialState,
        reducePuzzle,
        type PuzzleAction,
        type PuzzleEffect,
    } from "$lib/puzzle/puzzleGame"
    import { loadProgress, saveProgress } from "$lib/puzzle/storage"

    type HintAction = Extract<PuzzleAction, { type: "reveal-clue" | "reveal-letter" }>

    const { puzzle, isPlaytest = false }: { puzzle: Puzzle, isPlaytest?: boolean } = $props()

    const loadInitialState = (current: Puzzle) => {
        const initial = createInitialState()
        if (!browser || isPlaytest) {
            return initial
        }

        const saved = loadProgress(current.id)
        return saved ? reducePuzzle(current, initial, { type: "restore", progress: saved }).state : initial
    }

    // svelte-ignore state_referenced_locally
    const initialState = loadInitialState(puzzle)
    let game = $state.raw(initialState)
    let turns = $state(0)
    let toast = $state<PuzzleToastItem | null>(null)
    let nextToastId = 0
    // svelte-ignore state_referenced_locally
    const wasInitiallyComplete = isPuzzleComplete(puzzle, initialState)
    let isCompleteDismissed = $state(false)
    // svelte-ignore state_referenced_locally
    let isBoardInView = $state(isPlaytest)
    let gameElement: HTMLElement | undefined = $state()
    let boardElement: HTMLElement | undefined = $state()

    const rotateBoard = (direction: number) => {
        turns += direction
    }

    const runEffect = (effect: PuzzleEffect) => {
        switch (effect.type) {
            case "feedback":
                toast = { id: ++nextToastId, feedback: effect.feedback }
                return
            case "hide-toast":
                toast = null
                return
            case "save":
                if (!isPlaytest) {
                    saveProgress(puzzle.id, game)
                }
                return
        }
    }

    const dispatch = (action: PuzzleAction) => {
        const { state, effects } = reducePuzzle(puzzle, game, action)
        game = state

        for (const effect of effects) {
            runEffect(effect)
        }
    }

    let pendingHint = $state<HintAction | null>(null)

    const requestHint = (action: HintAction) => {
        if (hasUsedHints(game)) {
            dispatch(action)
            return
        }

        pendingHint = action
    }

    const confirmHint = () => {
        if (pendingHint) {
            dispatch(pendingHint)
        }

        pendingHint = null
    }

    const currentWord = $derived(getTraceWord(puzzle.grid, game.trace))
    const percent = $derived(getPercent(puzzle, game))
    const bonusGoal = $derived(getNextBonusGoal(puzzle, game))
    const isComplete = $derived(isPuzzleComplete(puzzle, game))
    const isShowingComplete = $derived(isComplete && !isCompleteDismissed)
    const foundTargets = $derived(game.foundTargets)
    const usedTiles = $derived(
        isComplete
            ? null
            : getUsedTiles(
                  puzzle.grid,
                  puzzle.targets.filter((word) => !foundTargets.includes(word))
              )
    )
    const hintGrid = $derived(getHintGrid(puzzle, game))

    const scrollToGame = (event: MouseEvent) => {
        event.preventDefault()
        gameElement?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    $effect(() => {
        if (isPlaytest) {
            isBoardInView = true
            return
        }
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
</script>

<article class="puzzle" class:playtest={isPlaytest}>
    {#if !isPlaytest}
        <section class="above page">
            <h1 class="logo">
                <span class="sr-only">Puzzle</span>
                <PuzzleLogo canAnimate />
            </h1>

            <div class="intro">
                <div class="choice-bar">
                    <a href="#game" onclick={scrollToGame}>Play</a>
                    <a href="/puzzle">All Puzzles</a>
                </div>
            </div>
        </section>
    {/if}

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
                    {turns}
                    {usedTiles}
                />
            </div>

            <div class="rank edge">
                <div class="meter">
                    <PercentMeter
                        {percent}
                        bonusFound={getBonusCount(game)}
                        bonusTotal={puzzle.bonusWords.length}
                    />
                </div>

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
                        <PuzzleToast {toast} ondismiss={() => (toast = null)} />
                    </div>
                </div>
            </div>

            <div class="count edge">
                <p>{game.foundTargets.length}/{puzzle.targets.length}</p>
            </div>

            <div class="words edge">
                <div class="found">
                    <PuzzleClues
                        {puzzle}
                        grid={hintGrid}
                        hints={game.hints}
                        foundBonus={game.foundBonus}
                        foundDirty={game.foundDirty}
                        onrevealclue={(word) => requestHint({ type: "reveal-clue", word })}
                        onrevealletter={(word) => requestHint({ type: "reveal-letter", word })}
                    />
                </div>
            </div>

            <div class="controls edge">
                <button
                    type="button"
                    class="control control-rotate edge"
                    aria-label="Rotate board"
                    onclick={() => rotateBoard(1)}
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

            {#if isShowingComplete}
                <div class="complete-overlay edge">
                    <PuzzleComplete
                        {percent}
                        {bonusGoal}
                        shouldCelebrate={!wasInitiallyComplete}
                        onreview={() => (isCompleteDismissed = true)}
                    />
                </div>
            {/if}
        </div>
    </section>
</article>

{#if !isPlaytest}
    <footer class="below page">
        <SiteLinks />
    </footer>
{/if}

{#if pendingHint}
    <HintWarning onconfirm={confirmHint} oncancel={() => (pendingHint = null)} />
{/if}

<Input isEnabled={isBoardInView && pendingHint === null} ondispatch={dispatch} onrotate={rotateBoard} />

<style>
    :global(html:has(.puzzle:not(.playtest))) {
        scroll-snap-type: y mandatory;
    }

    .puzzle.playtest {
        flex: 1;
        min-block-size: 0;
        display: flex;
        flex-direction: column;

        & .game-container {
            flex: 1;
            min-block-size: 0;
            block-size: 100%;
            scroll-snap-align: none;
        }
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
        --cols: 8;
        --rows: 4;

        scroll-snap-align: start;
    }

    .game-grid {
        grid-template-areas:
            "board board board board rank rank rank count"
            "board board board board words words words words"
            "board board board board words words words words"
            "board board board board controls controls controls controls";
    }

    .board {
        grid-area: board;
        overflow: hidden;
    }

    .rank {
        grid-area: rank;
        display: flex;
        flex-direction: column;
        min-block-size: 0;
    }

    .meter {
        padding: var(--space-2) var(--space-2) var(--space-1);
    }

    .count {
        grid-area: count;
        display: grid;
        place-items: center;
        font-variant-numeric: tabular-nums;
    }

    .current-word {
        --current-word-tile-size: min(100cqh, var(--space-8));

        position: relative;
        display: flex;
        flex: 1;
        align-items: center;
        justify-content: center;
        min-block-size: 0;
        padding: var(--space-1) var(--space-2);
        overflow: hidden;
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
        position: absolute;
        inset: 0;
        pointer-events: none;
    }

    .controls {
        grid-area: controls;
        grid-template-columns: repeat(3, 1fr);
        grid-template-rows: 1fr;
        grid-template-areas: "rotate submit backspace";
    }

    .complete-overlay {
        grid-area: 2 / 5 / 5 / 9;
        z-index: var(--z-raised);
        min-block-size: 0;
        overflow: hidden;
    }

    @media (width <= 37.5rem) {
        .game-container {
            --cols: 4;
            --rows: 7;
        }

        .game-grid {
            grid-template-areas:
                "rank rank rank count"
                "board board board board"
                "board board board board"
                "board board board board"
                "board board board board"
                "words words words controls"
                "words words words controls";
        }

        .controls {
            grid-template-columns: 1fr;
            grid-template-rows: 2fr 1fr 1fr;
            grid-template-areas:
                "rotate"
                "submit"
                "backspace";
        }

        .complete-overlay {
            grid-area: 6 / 1 / 8 / 5;
        }
    }
</style>
