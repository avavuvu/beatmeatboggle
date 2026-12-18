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
        class="bars flex gap-1 w-full h-48"
        class:has-axis={axis.length > 0}
        role="img"
        aria-label={label}
        style="--total: {total};"
        {@attach scrub}
    >
        {#each values as value, index}
            <div class="flex flex-col w-full h-full justify-end">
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
    .bars.has-axis {
        border-bottom: 1px solid var(--color-muted);
    }

    .bar {
        background-color: var(--color-foreground);
        animation: bar-grow 500ms ease-out paused both;
        animation-delay: calc(
            -1ms * clamp(0, var(--p) * var(--total) - var(--bar-start), 499)
        );
    }

    .axis {
        display: flex;
        justify-content: space-between;
        margin-top: 0.25rem;
        font-size: 0.75rem;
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
