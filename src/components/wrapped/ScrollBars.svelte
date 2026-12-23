<script lang="ts">
    import { scrub } from "$lib/wrapped/scroll"

    const START_MS = 200
    const STEP_MS = 100
    const GROW_MS = 500

    const {
        values,
        label,
        axis = [],
    }: { values: number[]; label: string; axis?: string[] } = $props()

    const top = $derived(Math.max(1, ...values))
    const total = $derived(START_MS + STEP_MS * (values.length - 1) + GROW_MS)
</script>

<figure>
    <div
        class="bars"
        class:has-axis={axis.length > 0}
        role="img"
        aria-label={label}
        style="--total: {total};"
        {@attach scrub}
    >
        {#each values as value, index}
            <div class="column">
                <div
                    class="bar"
                    style="--height: {(value / top) * 100}%; --bar-start: {START_MS + index * STEP_MS};"
                ></div>
            </div>
        {/each}
    </div>
    {#if axis.length > 0}
        <figcaption class="axis" aria-hidden="true">
            {#each axis as tick}
                <span>{tick}</span>
            {/each}
        </figcaption>
    {/if}
</figure>

<style>
    .bars {
        display: flex;
        gap: var(--space-1);
        inline-size: 100%;
        block-size: 12rem;

        &.has-axis {
            border-block-end: var(--border-width) solid var(--color-muted);
        }
    }

    .column {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        inline-size: 100%;
        block-size: 100%;
    }

    .bar {
        background-color: var(--color-foreground);
        animation: bar-grow var(--duration-slow) var(--ease-out) paused both;
        animation-delay: calc(
            -1ms * clamp(0, var(--p) * var(--total) - var(--bar-start), 499)
        );
    }

    .axis {
        display: flex;
        justify-content: space-between;
        margin-block-start: var(--space-1);
        font-size: var(--text-xs);
        color: var(--color-muted);
    }

    @keyframes bar-grow {
        from {
            height: 0;
        }
        to {
            height: var(--height);
        }
    }
</style>
