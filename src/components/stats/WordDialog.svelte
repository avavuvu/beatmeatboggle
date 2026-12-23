<script lang="ts">
    import { getDefinition, type DictionaryEntry } from "$lib/wiktionary/getWord"
    import { wipeDown } from "$lib/transitions"
    import { logo } from "@/icons/logo.svelte"

    type DefinitionState =
        | { type: "loading" }
        | { type: "definition"; data: DictionaryEntry }
        | { type: "error"; error: string }

    const {
        word,
        onclose,
    }: {
        word: string | null
        onclose: () => void
    } = $props()

    let dialog: HTMLDialogElement | undefined = $state()
    let entry = $state<DefinitionState | null>(null)

    $effect(() => {
        if (!dialog) return

        if (word && !dialog.open) {
            dialog.showModal()
        } else if (!word && dialog.open) {
            dialog.close()
        }
    })

    $effect(() => {
        if (!word) return

        let cancelled = false
        entry = { type: "loading" }

        getDefinition(word)
            .then((data) => {
                if (!cancelled) entry = { type: "definition", data }
            })
            .catch(() => {
                if (!cancelled) {
                    entry = {
                        type: "error",
                        error: `No definition found for ${word.toUpperCase()}`,
                    }
                }
            })

        return () => {
            cancelled = true
        }
    })

    const handleBackdropClick = (event: MouseEvent) => {
        if (event.target === dialog) {
            onclose()
        }
    }
</script>

<dialog
    bind:this={dialog}
    onclose={onclose}
    onclick={handleBackdropClick}
>
    {#if entry?.type === "definition"}
        <div in:wipeDown class="entry">
            <div class="content stack">
                <header class="header">
                    <h2>{entry.data.word}</h2>
                    <button type="button" class="link" onclick={onclose}>
                        Close
                    </button>
                </header>

                {#if entry.data.ipa && entry.data.ipa.length > 0}
                    <ul class="pronunciations cluster">
                        {#each entry.data.ipa as ipa}
                            <li>{ipa}</li>
                        {/each}
                    </ul>
                {/if}

                <p class="part-of-speech">{entry.data.partOfSpeech}</p>

                <ul class="meanings stack">
                    {#each entry.data.definitions ?? [] as definition}
                        <li>
                            <span class="bullet">{@render logo()}</span>
                            <span>{definition}</span>
                        </li>
                    {/each}
                </ul>
            </div>

            <div class="source">
                From
                <a
                    href={entry.data.wiktionaryLink}
                    class="link"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Wiktionary
                </a>
            </div>
        </div>
    {:else if entry?.type === "error"}
        <div in:wipeDown class="content stack">
            <header class="header">
                <h2 class="error-text">{entry.error}</h2>
                <button type="button" class="link" onclick={onclose}>
                    Close
                </button>
            </header>
        </div>
    {:else if entry?.type === "loading"}
        <div class="loading" role="status" aria-label="Loading definition">
            <div class="spinner icon">{@render logo()}</div>
        </div>
    {/if}
</dialog>

<style>
    dialog {
        block-size: min(24rem, 80dvh);
        padding: 0;
        overflow: hidden;
    }

    .entry {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        inline-size: 100%;
        block-size: 100%;
        overflow-y: auto;
    }

    .content {
        --stack-space: var(--space-2);
        padding: var(--space-4);
    }

    .header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: var(--space-4);
    }

    .pronunciations {
        --cluster-space: var(--space-2);
        font-family: var(--font-compat);
    }

    .part-of-speech,
    .error-text {
        font-style: italic;
    }

    .meanings {
        --stack-space: var(--space-1);
        padding-inline-start: var(--space-2);

        & li {
            display: flex;
            align-items: baseline;
            gap: var(--space-2);
        }
    }

    .bullet {
        flex-shrink: 0;
        display: inline-block;
        inline-size: var(--space-4);
        block-size: var(--space-4);
        vertical-align: middle;
    }

    .source {
        padding-inline: var(--space-3);
        background-color: var(--color-foreground);
        color: var(--color-surface);
        text-align: end;
    }

    .loading {
        display: flex;
        justify-content: center;
        align-items: center;
        inline-size: 100%;
        block-size: 100%;
    }

    .icon {
        inline-size: var(--space-7);
        block-size: var(--space-7);
    }
</style>
