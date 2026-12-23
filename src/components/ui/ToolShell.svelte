<script lang="ts">
    import type { Snippet } from "svelte"

    const {
        title,
        children,
    }: {
        title: string
        children: Snippet
    } = $props()
</script>

<div class="tool">
    <div class="tool-column">
        <header class="page-header">
            <h1>{title}</h1>
            <a href="/" class="link">Return Home</a>
        </header>

        <div class="stack">
            {@render children()}
        </div>
    </div>
</div>

<style>
    .tool {
        display: flex;
        justify-content: center;
        align-items: center;
        min-block-size: 100dvh;
        padding-block: var(--space-7);
        padding-inline: var(--space-4);
    }

    .tool-column {
        inline-size: min(100%, var(--measure-form));
    }
</style>
