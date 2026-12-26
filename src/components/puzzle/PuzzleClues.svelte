<script lang="ts">
    import { slide } from "svelte/transition"
    import { getTileText } from "$lib/board/grid"
    import {
        getBlankParts,
        getHintBlank,
        getMaximumExtraLetters,
        getWordHint,
        type HintCell,
        type HintGrid,
        type Puzzle,
        type WordHint,
    } from "$lib/puzzle/puzzle"

    const {
        puzzle,
        grid,
        hints,
        foundBonus,
        foundDirty,
        onrevealclue,
        onrevealletter,
    }: {
        puzzle: Puzzle
        grid: HintGrid
        hints: Readonly<Record<string, WordHint>>
        foundBonus: ReadonlyArray<string>
        foundDirty: ReadonlyArray<string>
        onrevealclue: (word: string) => void
        onrevealletter: (word: string) => void
    } = $props()

    let selected = $state<{ letter: string, length: number } | null>(null)

    const isSelected = (letter: string, cell: HintCell) =>
        selected?.letter === letter && selected.length === cell.length

    const selectCell = (letter: string, cell: HintCell) => {
        selected = isSelected(letter, cell) ? null : { letter, length: cell.length }
    }

    const bonusWords = $derived(
        [...foundBonus, ...foundDirty].toSorted((a, b) => a.localeCompare(b))
    )

    const getCellWords = (cell: HintCell) =>
        [...cell.found, ...cell.remaining].toSorted((a, b) => a.localeCompare(b))
</script>

<div class="clues-panel">
    <div class="hints" style:--length-count={grid.lengths.length}>
        <span></span>
        {#each grid.lengths as length (length)}
            <span class="heading">{length}</span>
        {/each}
        <span></span>

        {#each grid.rows as row (row.letter)}
            <span class="heading">{getTileText(row.letter).toUpperCase()}</span>

            {#each row.cells as cell (cell.length)}
                {#if cell.total === 0}
                    <span></span>
                {:else}
                    <button
                        type="button"
                        class="cell"
                        class:complete={cell.remaining.length === 0}
                        class:selected={isSelected(row.letter, cell)}
                        aria-expanded={isSelected(row.letter, cell)}
                        aria-label="{cell.length}{getTileText(row.letter)}: {cell.remaining.length} of {cell.total}"
                        onclick={() => selectCell(row.letter, cell)}
                    >
                        {cell.remaining.length === 0 ? "" : cell.remaining.length}
                    </button>
                {/if}
            {/each}
            <span></span>

            {#each row.cells as cell (cell.length)}
                {#if isSelected(row.letter, cell)}
                    <div
                        class="entries"
                        transition:slide={{ duration: 200 }}
                        onintroend={(event) =>
                            event.currentTarget.scrollIntoView({
                                block: "nearest",
                                behavior: "smooth",
                            })}
                    >
                        <h3>
                            <span>{cell.length}{getTileText(row.letter).toUpperCase()}</span>
                            <span class="count">{cell.found.length}/{cell.total}</span>
                        </h3>

                        <ol class="word-list">
                            {#each getCellWords(cell) as word (word)}
                                {@const isFound = cell.found.includes(word)}
                                {@const hint = getWordHint(hints, word)}
                                {@const clue = puzzle.clues?.[word]}

                                {#if isFound}
                                    <li class="entry found">
                                        <span class="word">{word}</span>
                                        {#if hint.hasClue && clue}
                                            <p class="clue">{clue}</p>
                                        {/if}
                                    </li>
                                {:else}
                                    {@const parts = getBlankParts(word, hint.letters)}
                                    {@const canClue = Boolean(clue) && !hint.hasClue}
                                    {@const canLetter = hint.letters < getMaximumExtraLetters(word)}
                                    <li class="entry">
                                        {#if canClue}
                                            <button
                                                type="button"
                                                class="row-action"
                                                onclick={() => onrevealclue(word)}
                                            >
                                                <span
                                                    class="blank"
                                                    aria-label={getHintBlank(word, hint.letters)}
                                                >
                                                    <span aria-hidden="true">{parts.shown}</span>{#if parts.hiddenLength > 0}<span
                                                            class="slots"
                                                            style:--slot-count={parts.hiddenLength}
                                                            aria-hidden="true"
                                                        ></span>{/if}
                                                </span>
                                                <span class="action link">clue</span>
                                            </button>
                                        {:else}
                                            <div class="row-head">
                                                <span
                                                    class="blank"
                                                    aria-label={getHintBlank(word, hint.letters)}
                                                >
                                                    <span aria-hidden="true">{parts.shown}</span>{#if parts.hiddenLength > 0}<span
                                                            class="slots"
                                                            style:--slot-count={parts.hiddenLength}
                                                            aria-hidden="true"
                                                        ></span>{/if}
                                                </span>
                                                {#if canLetter}
                                                    <button
                                                        type="button"
                                                        class="action link"
                                                        aria-label="Reveal next letter"
                                                        onclick={() => onrevealletter(word)}
                                                    >
                                                        +letter
                                                    </button>
                                                {/if}
                                            </div>
                                            {#if hint.hasClue && clue}
                                                <p class="clue">{clue}</p>
                                            {/if}
                                        {/if}
                                    </li>
                                {/if}
                            {/each}
                        </ol>
                    </div>
                {/if}
            {/each}
        {/each}
    </div>

    {#if bonusWords.length > 0}
        <section class="bonus-section">
            <h3>
                <span>bonus</span>
                <span class="count">{bonusWords.length}</span>
            </h3>
            <ul class="bonus-list">
                {#each bonusWords as word (word)}
                    <li>{word}</li>
                {/each}
            </ul>
        </section>
    {/if}
</div>

<style>
    .clues-panel {
        display: flex;
        flex-direction: column;
        inline-size: 100%;
    }

    .hints {
        display: grid;
        grid-template-columns:
            var(--space-7)
            repeat(var(--length-count), minmax(0, var(--space-7)))
            minmax(0, 1fr);
        gap: var(--space-1);
        align-items: center;
        justify-items: center;
        inline-size: 100%;
        padding: var(--space-2);
        font-variant-numeric: tabular-nums;
    }

    .heading {
        font-weight: bold;
    }

    .cell {
        inline-size: 100%;
        aspect-ratio: 1;
        border: var(--border-width) solid var(--color-border);
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);

        &.complete {
            background-color: var(--color-foreground);
        }

        &.selected {
            box-shadow: inset 0 0 0 3px var(--color-foreground);
        }

        &.complete.selected {
            box-shadow: inset 0 0 0 3px var(--color-surface);
        }
    }

    .entries {
        grid-column: 1 / -1;
        justify-self: stretch;
        border-block: var(--border-width) solid var(--color-border);
        padding-block: var(--space-2);

        & h3 {
            display: flex;
            justify-content: space-between;
            font-weight: bold;
            margin-block-end: var(--space-1);
        }

        & .count {
            font-variant-numeric: tabular-nums;
        }
    }

    .word-list {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
    }

    .entry {
        display: flex;
        flex-direction: column;
    }

    .row-action,
    .row-head {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: var(--space-3);
        inline-size: 100%;
        text-align: start;
    }

    .row-action {
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);

        &:hover,
        &:focus-visible {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }

    .clue {
        margin-inline-start: var(--space-4);
        font-style: italic;
    }

    .slots {
        display: inline-block;
        inline-size: calc(var(--slot-count) * 1ch);
        block-size: 1em;
        background: repeating-linear-gradient(
                to right,
                transparent 0 0.15ch,
                currentColor 0.15ch 0.85ch,
                transparent 0.85ch 1ch
            )
            left bottom / 100% 2px no-repeat;
    }

    .action {
        flex-shrink: 0;
        white-space: nowrap;
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);

        &:hover,
        &:focus-visible {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }

    .bonus-section {
        border-block-start: var(--border-width) solid var(--color-border);
        padding: var(--space-2) var(--space-3);

        & h3 {
            display: flex;
            justify-content: space-between;
            font-weight: bold;
        }

        & .count {
            font-variant-numeric: tabular-nums;
        }
    }

    .bonus-list {
        display: flex;
        flex-wrap: wrap;
        gap: 0 var(--space-3);
        padding-block-start: var(--space-1);
        font-style: italic;
    }

    @media (width <= 37.5rem) {
        .hints {
            grid-template-columns:
                var(--space-6)
                repeat(var(--length-count), minmax(0, var(--space-7)))
                minmax(0, 1fr);
        }
    }
</style>
