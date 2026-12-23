<script lang="ts">
    import WordButton from "./WordButton.svelte"

    export type WordMarks = {
        found?: boolean
        unique?: boolean
        rare?: boolean
    }

    const {
        words,
        selectedWord,
        onWordClick,
        marks,
        rareLabel = true,
    }: {
        words: string[]
        selectedWord: string | null
        onWordClick: (word: string) => void
        marks?: (word: string) => WordMarks
        rareLabel?: boolean
    } = $props()
</script>

<ul class="cluster">
    {#each words as word}
        {@const isSelected = selectedWord === word}
        {@const wordMarks = marks?.(word)}
        {@const label =
            wordMarks?.rare && rareLabel
                ? "rare!"
                : wordMarks?.unique
                  ? "unique!"
                  : null}

        <li class:found={wordMarks?.found} class:rare={wordMarks?.rare}>
            <WordButton
                {word}
                selected={isSelected}
                onclick={() => onWordClick(word)}
            />
            {#if label && !isSelected}
                <span class="label">{label}</span>
            {/if}
        </li>
    {/each}
</ul>

<style>
    ul {
        --cluster-space: var(--space-3) var(--space-2);
        --cluster-align: baseline;
        block-size: min-content;
    }

    li {
        position: relative;
        display: flex;
        inline-size: max-content;
    }

    .found {
        background-color: var(--color-muted);
        color: var(--color-surface);
    }

    .rare {
        text-decoration: underline;
        text-underline-offset: 3px;
    }

    .label {
        position: absolute;
        inset-inline-start: 50%;
        inset-block-end: -8px;
        transform: translateX(-50%);
        font-size: 0.625rem;
        white-space: nowrap;
        pointer-events: none;
        color: var(--color-foreground);
    }
</style>
