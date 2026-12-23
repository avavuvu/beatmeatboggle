<script>
    import definitionManager from "$lib/DefinitionManager.svelte"
    import { wipeDown } from "$lib/transitions"
    import { logo } from "./icons/logo.svelte"

    const entry = $derived(definitionManager.currentDefinition)
</script>

{#if entry}
    <div class="definition">
        {#if entry.type === "definition"}
            <div in:wipeDown class="entry">
                <div class="content">
                    <div class="header">
                        <h2>{entry.data.word}</h2>

                        <button
                            class="link"
                            onclick={() => definitionManager.clearWord()}
                            >Close</button
                        >
                    </div>
                    <ul class="pronunciations">
                        {#each entry.data.ipa as ipa}
                            <li>{ipa}</li>
                        {/each}
                    </ul>
                    <p class="part-of-speech">{entry.data.partOfSpeech}</p>
                    <ul class="meanings">
                        {#each entry.data.definitions as definition}
                            <li>
                                <span class="bullet">{@render logo()}</span
                                >{definition}
                            </li>
                        {/each}
                    </ul>
                </div>
                <div class="source">
                    From <a
                        href={entry.data.wiktionaryLink}
                        class="link"
                        target="_blank"
                        rel="noopener noreferrer">Wiktionary</a
                    >
                </div>
            </div>
        {:else if entry.type === "error"}
            <div class="content">
                <h2 class="hint">{entry.error}</h2>
                <button
                    class="link"
                    onclick={() => definitionManager.clearWord()}>Close</button
                >
            </div>
        {:else}
            <div class="content loading">
                <div class="spinner">{@render logo()}</div>
            </div>
        {/if}
    </div>
{/if}

<style>
    .definition {
        inline-size: 100%;
        block-size: 100%;
        background-color: var(--color-surface);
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
        padding: var(--space-2);
    }

    .header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
    }

    .pronunciations {
        display: flex;
        flex-wrap: wrap;
        column-gap: var(--space-2);
        font-family: var(--font-compat);
    }

    .part-of-speech {
        font-style: italic;
    }

    .meanings {
        padding-inline: var(--space-4);
    }

    .bullet {
        display: inline-block;
        inline-size: var(--space-4);
        block-size: var(--space-4);
        margin-inline-end: var(--space-2);
        vertical-align: middle;
    }

    .source {
        inline-size: 100%;
        padding-inline: var(--space-2);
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

    .spinner {
        inline-size: var(--space-7);
        block-size: var(--space-7);
    }
</style>
