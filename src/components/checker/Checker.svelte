<script lang="ts">
    import definitionManager from "$lib/DefinitionManager.svelte"
    import { officialWords, scrabbleWords } from "$lib/dictionary/lists"
    import Definition from "@/Definition.svelte"
    import { cross } from "@/icons/cross.svelte"
    import { tick } from "@/icons/tick.svelte"

    import { fade, slide } from "svelte/transition"
    import Toggle from "@/settings/Toggle.svelte"
    import ToolShell from "@/ui/ToolShell.svelte"

    const {
        preloaded,
        loadWithScrabble = false,
    }: {
        preloaded?: string
        loadWithScrabble?: boolean
    } = $props()

    const officialList = officialWords
    const scrabbleList = scrabbleWords

    // svelte-ignore state_referenced_locally
    let useScrabble = $state(loadWithScrabble)

    // svelte-ignore state_referenced_locally
    let input = $state(preloaded ?? "")

    // svelte-ignore state_referenced_locally
    let testWord = $state(input)

    const outcome = $derived.by(() => {
        const normalizedWord = testWord.toLowerCase().trim()

        if (!normalizedWord) {
            return null
        }

        return {
            word: normalizedWord,
            isWord: (useScrabble ? scrabbleList : officialList).has(
                normalizedWord
            ),
        }
    })

    const define = () => {
        definitionManager.setWord(testWord)
    }
</script>

<ToolShell title="Boggle Word Checker">
    <form
        onsubmit={(event) => {
            event.preventDefault()
            testWord = input
        }}
        class="panel tool-form stack"
    >
        <span>
            Is
            <input
                class="word-input"
                type="text"
                bind:value={input}
            />
            a word?
        </span>
        <button type="submit" class="button">Check</button>
    </form>

    {#if outcome}
        <div class="panel result" transition:slide>
            {#key outcome.word}
                <div in:fade class="verdict stack">
                    <div class="verdict-icon">
                        {#if outcome.isWord}
                            {@render tick()}
                        {:else}
                            {@render cross()}
                        {/if}
                    </div>
                    <span>
                        {outcome.word.toUpperCase()}

                        {#if outcome.isWord}
                            is a word
                        {:else}
                            is NOT a word
                        {/if}

                        {#if useScrabble}
                            in Scrabble
                        {/if}
                    </span>

                    <button onclick={define} class="button">
                        Define {outcome.word}
                    </button>
                </div>
            {/key}

            <div class="definition">
                <Definition />
            </div>
        </div>
    {/if}

    <div class="stack">
        <Toggle
            bind:checked={useScrabble}
            heading="dictionary"
            optionOn="Use Scrabble Dictionary"
            compact
        />

        <p class="muted">
            The Boggle board game does not have an official word list. This
            word checker is designed for the online word game <a
                class="link"
                href="/">Beat Me at Boggle</a
            >. It can also be used for games of pen-and-paper Boggle, as
            well as Scrabble and other word games.
            <a class="link" href="/about/words"
                >Click here to find out what counts as a word.</a
            >
        </p>
    </div>
</ToolShell>

<style>
    .tool-form {
        justify-content: center;
        align-items: center;
        min-block-size: 12rem;
    }

    .word-input {
        inline-size: 9rem;
        padding: var(--space-2);
        text-transform: lowercase;
    }

    .result {
        display: grid;
        grid-template: 1fr / 1fr;
        min-block-size: 9rem;
        text-align: center;

        & > * {
            grid-area: 1 / 1;
        }
    }

    .definition {
        text-align: start;

        &:empty {
            pointer-events: none;
        }
    }

    .verdict {
        --stack-space: var(--space-2);
        justify-content: center;
        align-items: center;
    }

    .verdict-icon {
        inline-size: var(--space-7);
    }
</style>
