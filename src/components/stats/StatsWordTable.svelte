<script lang="ts">
    import type { WordStat } from "$lib/stats/types"
    import { tick } from "@/icons/tick.svelte"

    const {
        words,
        playerWords = null,
        avaWords = null,
        selectedWord = null,
        previewCount = 10,
        onselect,
    }: {
        words: WordStat[]
        playerWords?: Set<string> | null
        avaWords?: Set<string> | null
        selectedWord?: string | null
        previewCount?: number
        onselect: (word: WordStat) => void
    } = $props()

    let query = $state("")
    let showAll = $state(false)

    const normalizedQuery = $derived(query.trim().toLowerCase())

    const filtered = $derived(
        normalizedQuery
            ? words.filter(({ word }) =>
                  word.toLowerCase().includes(normalizedQuery)
              )
            : words
    )

    const visibleWords = $derived(
        showAll || normalizedQuery ? filtered : filtered.slice(0, previewCount)
    )
</script>

<div class="stack">
    <div class="toolbar">
        <h2>Most common words</h2>

        <input
            type="search"
            class="search"
            placeholder="Search words..."
            aria-label="Search words on this board"
            bind:value={query}
        />
    </div>

    <p class="prompt">Tap a word to see its definition</p>

    {#if filtered.length === 0}
        <p>No matching words.</p>
    {:else}
        <table class="data-table">
            <thead>
                <tr>
                    <th>Word</th>
                    <th class="numeric">Play %</th>
                    {#if playerWords}
                        <th class="mark-col">You</th>
                    {/if}
                    {#if avaWords}
                        <th class="mark-col">Ava</th>
                    {/if}
                </tr>
            </thead>
            <tbody>
                {#each visibleWords as entry (entry.word)}
                    <tr>
                        <td>
                            <button
                                type="button"
                                class="word-button"
                                class:selected={selectedWord === entry.word}
                                onclick={() => onselect(entry)}
                            >
                                {entry.word.toLowerCase()}
                            </button>
                        </td>
                        <td class="numeric">
                            {#if entry.plays === 0}
                                0%
                            {:else if entry.percentage <= 1}
                                {entry.plays}
                                {entry.plays === 1
                                    ? "very clever person"
                                    : "people"}
                            {:else}
                                {entry.percentage.toFixed(2)}%
                            {/if}
                        </td>
                        {#if playerWords}
                            <td class="mark-col">
                                {#if playerWords.has(entry.word)}
                                    <span class="mark" aria-label="Yes">{@render tick()}</span>
                                {/if}
                            </td>
                        {/if}
                        {#if avaWords}
                            <td class="mark-col">
                                {#if avaWords.has(entry.word)}
                                    <span class="mark" aria-label="Yes">{@render tick()}</span>
                                {/if}
                            </td>
                        {/if}
                    </tr>
                {/each}
            </tbody>
        </table>

        {#if !showAll && !normalizedQuery && filtered.length > previewCount}
            <button
                type="button"
                class="link show-all"
                onclick={() => (showAll = true)}
            >
                show all ({filtered.length})
            </button>
        {/if}
    {/if}
</div>

<style>
    .toolbar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: var(--space-3);
    }

    .search {
        inline-size: min(100%, 16rem);
    }

    .prompt {
        font-style: italic;
    }

    .numeric {
        text-align: end;
    }

    .mark-col {
        inline-size: 4ch;
        text-align: center;
        padding-inline-end: 0;
    }

    .mark {
        display: inline-block;
        inline-size: 1em;
        block-size: 1em;
        vertical-align: middle;
    }

    .word-button {
        text-align: start;
        transition:
            background-color var(--duration) var(--ease-out),
            color var(--duration) var(--ease-out);

        &.selected {
            text-decoration: underline;
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }

    .show-all {
        align-self: center;
        font-weight: bold;
    }
</style>
