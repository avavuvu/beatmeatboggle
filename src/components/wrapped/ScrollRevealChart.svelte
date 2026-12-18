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
    class="flex gap-1 w-full h-48 mt-4"
    role="img"
    aria-label={bars.map((bar) => `${bar.name} ${Math.floor(bar.score)}`).join(", ")}
    style="--total: {total};"
    {@attach scrubOver(0.28, 1)}
>
    {#each bars as bar, index (bar.name)}
        {@const ratio = bar.score / topScore}
        <div class="flex flex-col w-full min-w-0 justify-end text-sm text-center relative">
            <div
                class="label appear text-center w-full text-surface absolute"
                class:move={ratio < 0.35}
                style="--bar-start: {index * STEP_MS};"
            >
                <p class="truncate px-1">{bar.name}</p>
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
    .move {
        position: unset;
        color: var(--color-foreground);
    }

    .label {
        padding-bottom: 0.25rem;
    }

    .label p {
        padding-bottom: 0;
    }

    .bar {
        background-color: var(--color-foreground);
    }

    .bar.player {
        background-color: var(--color-muted);
    }

    .appear,
    .rise {
        animation-duration: 500ms;
        animation-timing-function: ease-out;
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
