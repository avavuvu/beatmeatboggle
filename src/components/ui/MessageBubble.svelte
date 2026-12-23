<script lang="ts">
    import type { Snippet } from "svelte"

    const {
        onclick,
        children,
    }: {
        onclick?: () => void
        children: Snippet
    } = $props()
</script>

{#if onclick}
    <button type="button" class="bubble link" {onclick}>
        {@render children()}
        <span class="tail" aria-hidden="true"></span>
    </button>
{:else}
    <div class="bubble">
        {@render children()}
        <span class="tail" aria-hidden="true"></span>
    </div>
{/if}

<style>
    .bubble {
        position: relative;
        max-inline-size: 85%;
        min-inline-size: 0;
        padding: var(--space-2) var(--space-3);
        border-radius: 1rem;
        border-end-end-radius: 0.25rem;
        background-color: var(--color-foreground);
        color: var(--color-surface);
        font-family: var(--font-ui);
        font-size: var(--text-sm);
        line-height: 1.3;
        text-align: start;
    }

    .tail {
        position: absolute;
        inset-block-end: 0;
        inset-inline-end: -6px;
        inline-size: 12px;
        block-size: 12px;
        border-end-end-radius: 0.5rem;
        background-color: var(--color-foreground);
        clip-path: polygon(0 0, 0% 100%, 100% 100%);
    }
</style>
