<script lang="ts">
    import { solve } from "$lib/dictionary/solver"
    import Definition from "@/Definition.svelte"
    import Head from "@/styling/Head.svelte"
    import WordList from "@/WordList.svelte"
    import BoardInput from "@/BoardInput.svelte"
    import ToolShell from "@/ui/ToolShell.svelte"
    import { fade, slide } from "svelte/transition"
    import { page } from "$app/state"
    import definitionManager from "$lib/DefinitionManager.svelte"
    import type { PageData } from "./$types"

    const { data }: { data: PageData } = $props()

    const ALPHABET = "abcdefghijklmnoqrstuvwxyz"

    // svelte-ignore state_referenced_locally
    let size = $state(data.size ?? 4)

    // svelte-ignore state_referenced_locally
    let board = $state(
        Array.from(
            { length: 49 },
            (_, i) => data.letters?.[i] ?? ALPHABET[i % 25]
        )
    )

    let solution: string[] | null = $state(null)
    let showOptions = $state(false)
    let showExportUrl = $state(false)
    let selectedWord = $state<string | null>(null)

    const onWordClick = (word: string) => {
        if (selectedWord === word) {
            definitionManager.setWord(word)
            return
        }

        definitionManager.clearWord()
        selectedWord = word
    }

    const onsubmit = (event: SubmitEvent) => {
        event.preventDefault()

        solution = [...solve(board.slice(0, size * size), size)].toSorted()
    }

    const shareUrl = $derived.by(() => {
        const letters = board
            .slice(0, size * size)
            .join("")
            .toUpperCase()
        const params = new URLSearchParams({ size: String(size), letters })

        return `${page.url.origin}${page.url.pathname}?${params.toString()}`
    })
</script>

<Head
    title="Boggle Board Solver"
    description="Find every possible combination of words from your Boggle board, for 4x4, 5x5, 6x6, and 7x7 Boggle boards"
/>

<ToolShell title="Boggle Board Solver">
    <form {onsubmit} class="panel tool-form stack">
        <div class="board-input">
            <BoardInput {size} bind:letters={board} />
        </div>

        <div class="cluster buttons">
            <button
                type="button"
                onclick={() => (showOptions = !showOptions)}
                class="button"
            >
                Options
            </button>
            <button class="button">Solve</button>
        </div>
    </form>

    {#if showOptions}
        <div class="panel stack" transition:slide>
            <div class="size-field">
                <label for="size">Size</label>
                <input
                    name="size"
                    id="size"
                    type="number"
                    bind:value={size}
                    min="2"
                    max="7"
                />
            </div>

            <div class="stack export">
                <button
                    type="button"
                    onclick={() => (showExportUrl = true)}
                    class="button"
                >
                    Export
                </button>

                {#if showExportUrl}
                    <input
                        readonly
                        class="export-url"
                        value={shareUrl}
                        onclick={(event) => event.currentTarget.select()}
                    />
                {/if}
            </div>
        </div>
    {/if}

    {#if solution}
        <div class="panel result" transition:slide>
            <div in:fade class="stack">
                <p class="hint">Click on a word to see its definition</p>
                <WordList words={solution} {selectedWord} {onWordClick} />
            </div>

            <div class="definition">
                <Definition />
            </div>
        </div>
    {/if}
</ToolShell>

<style>
    .tool-form {
        justify-content: center;
        align-items: center;
        min-block-size: 12rem;
    }

    .board-input {
        inline-size: 100%;
        max-inline-size: 28rem;
        margin-inline: auto;
        font-size: var(--text-2xl);
        line-height: 1;

        @media (width >= 40rem) {
            font-size: var(--text-3xl);
        }

        @media (width >= 48rem) {
            font-size: var(--text-4xl);
        }
    }

    .buttons {
        --cluster-space: var(--space-2);
    }

    .size-field {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        inline-size: fit-content;
        border: var(--border-width) solid var(--color-border);
        padding-inline: var(--space-2);

        & input {
            inline-size: 5rem;
            border: 0;
            padding-inline: var(--space-4);
        }
    }

    .export {
        --stack-space: var(--space-2);
    }

    .export-url {
        inline-size: 100%;
    }

    .result {
        display: grid;
        grid-template: 1fr / 1fr;
        min-block-size: 9rem;

        & > * {
            grid-area: 1 / 1;
        }
    }

    .definition:empty {
        pointer-events: none;
    }
</style>
