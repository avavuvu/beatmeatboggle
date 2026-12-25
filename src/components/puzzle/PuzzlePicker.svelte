<script lang="ts">
    const { count, selectedIndex }: { count: number, selectedIndex: number } = $props()
</script>

<nav class="picker" aria-label="Test boards">
    {#each { length: count }, index}
        <a
            href="?board={index + 1}#game"
            aria-current={index === selectedIndex ? "page" : undefined}
        >
            {index + 1}
        </a>
    {/each}
</nav>

<style>
    .picker {
        position: absolute;
        inset-block-start: 0;
        inset-inline: 0;
        z-index: var(--z-dropdown);
        display: flex;
        justify-content: center;
        background-color: var(--color-surface);
    }

    a {
        flex: 0 1 var(--space-7);
        padding-block: var(--space-1);
        text-align: center;
        font-variant-numeric: tabular-nums;

        &[aria-current] {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }
</style>
