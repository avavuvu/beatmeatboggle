<script lang="ts">
    import type { Snippet } from "svelte"

    const {
        title,
        width = "page",
        prose = false,
        actions,
        children,
    }: {
        title: string
        width?: "narrow" | "form" | "prose" | "page"
        prose?: boolean
        actions?: Snippet
        children: Snippet
    } = $props()
</script>

<div class="page" data-width={width}>
    <header class="page-header">
        <h1>{title}</h1>
        <a href="/" class="link">Return Home</a>
        {#if actions}
            <div class="page-header-end">
                {@render actions()}
            </div>
        {/if}
    </header>

    <main class="panel" class:prose>
        {@render children()}
    </main>
</div>
