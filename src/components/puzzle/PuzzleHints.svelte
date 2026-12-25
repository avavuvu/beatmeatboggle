<script lang="ts">
    import { slide } from "svelte/transition"
    import { getTileText } from "$lib/board/grid"
    import { getHintBlank, type HintCell, type HintGrid } from "$lib/puzzle/puzzle"
    import WordGroupList from "./WordGroupList.svelte"

    const { grid }: { grid: HintGrid } = $props()

    let selected = $state<{ letter: string, length: number } | null>(null)

    const isSelected = (letter: string, cell: HintCell) =>
        selected?.letter === letter && selected.length === cell.length

    const selectCell = (letter: string, cell: HintCell) => {
        selected = isSelected(letter, cell) ? null : { letter, length: cell.length }
    }
</script>

<div class="hints" style:--length-count={grid.lengths.length}>
    <span></span>
    {#each grid.lengths as length (length)}
        <span class="heading">{length}</span>
    {/each}

    {#each grid.rows as row (row.letter)}
        <span class="heading">{getTileText(row.letter).toUpperCase()}</span>

        {#each row.cells as cell (cell.length)}
            {#if cell.total === 0}
                <span></span>
            {:else}
                <button
                    type="button"
                    class="cell"
                    class:complete={cell.found.length === cell.total}
                    class:selected={isSelected(row.letter, cell)}
                    aria-expanded={isSelected(row.letter, cell)}
                    aria-label="{cell.length}{getTileText(row.letter)}: {cell.total - cell.found.length} of {cell.total}"
                    onclick={() => selectCell(row.letter, cell)}
                >
                    {cell.found.length === cell.total ? "" : cell.total - cell.found.length}
                </button>
            {/if}
        {/each}

        {#each row.cells as cell (cell.length)}
            {#if isSelected(row.letter, cell)}
                <div
                    class="entries"
                    transition:slide={{ duration: 200 }}
                    onintroend={(event) =>
                        event.currentTarget.scrollIntoView({ block: "nearest", behavior: "smooth" })}
                >
                    <h3>
                        <span>{cell.length}{getTileText(row.letter).toUpperCase()}</span>
                        <span class="count">{cell.found.length}/{cell.total}</span>
                    </h3>
                    <WordGroupList group={cell} blank={getHintBlank(row.letter, cell.length)} />
                </div>
            {/if}
        {/each}
    {/each}
</div>

<style>
    .hints {
        display: grid;
        grid-template-columns: var(--space-7) repeat(var(--length-count), var(--space-7));
        gap: var(--space-1);
        align-items: center;
        justify-items: center;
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
        }

        & .count {
            font-variant-numeric: tabular-nums;
        }
    }

    @media (width <= 37.5rem) {
        .hints {
            grid-template-columns: var(--space-6) repeat(var(--length-count), minmax(0, var(--space-7)));
        }
    }
</style>
