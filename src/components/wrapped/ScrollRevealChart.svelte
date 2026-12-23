<script lang="ts">
    import { scrubOver } from "$lib/wrapped/scroll"

    const STEP_MS = 400
    const BAR_MS = 500

    const {
        score = null,
        avaScore = null,
        averageScore = null,
    }: {
        score?: number | null
        avaScore?: number | null
        averageScore?: number | null
    } = $props()

    const bars = $derived(
        [
            score != null ? { name: "You!", score, isPlayer: true } : null,
            avaScore != null ? { name: "Ava", score: avaScore, isPlayer: false } : null,
            averageScore != null ? { name: "Average", score: averageScore, isPlayer: false } : null,
        ].filter((bar): bar is { name: string; score: number; isPlayer: boolean } => bar !== null)
    )

    const topScore = $derived(Math.max(1, ...bars.map((bar) => bar.score)))
    const total = $derived(STEP_MS * Math.max(0, bars.length - 1) + BAR_MS)
</script>

<div
    class="chart"
    role="img"
    aria-label={bars.map((bar) => `${bar.name} ${Math.floor(bar.score)}`).join(", ")}
    style="--total: {total};"
    {@attach scrubOver(0.28, 1)}
>
    {#each bars as bar, index (bar.name)}
        {@const ratio = bar.score / topScore}
        <div class="column">
            <div
                class="label appear"
                class:move={ratio < 0.35}
                style="--bar-start: {index * STEP_MS};"
            >
                <p class="name">{bar.name}</p>
                <p>{Math.floor(bar.score)}</p>
            </div>
            <div
                class="bar rise"
                class:player={bar.isPlayer}
                style="--height: {ratio * 100}%; --bar-start: {index * STEP_MS};"
            ></div>
        </div>
    {/each}
</div>

<style>
    .chart {
        display: flex;
        gap: var(--space-1);
        inline-size: 100%;
        block-size: 12rem;
        margin-block-start: var(--space-4);
    }

    .column {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        inline-size: 100%;
        min-inline-size: 0;
        font-size: var(--text-sm);
        text-align: center;
    }

    .label {
        position: absolute;
        inline-size: 100%;
        padding-block-end: var(--space-1);
        color: var(--color-surface);
        text-align: center;
    }

    .name {
        overflow: hidden;
        padding-inline: var(--space-1);
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .move {
        position: unset;
        color: var(--color-foreground);
    }

    .bar {
        background-color: var(--color-foreground);

        &.player {
            background-color: var(--color-muted);
        }
    }

    .appear,
    .rise {
        animation-duration: var(--duration-slow);
        animation-timing-function: var(--ease-out);
        animation-fill-mode: both;
        animation-play-state: paused;
        animation-delay: calc(
            -1ms * clamp(0, var(--p) * var(--total) - var(--bar-start), 499)
        );
    }

    .appear {
        animation-name: appear;
    }

    .rise {
        animation-name: rise;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @keyframes rise {
        from {
            height: 0;
        }
        to {
            height: var(--height);
        }
    }
</style>
