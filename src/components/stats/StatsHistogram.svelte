<script lang="ts">
    import type { ScoreCount } from "$lib/stats/types"
    import { fade } from "svelte/transition"

    type Bin = {
        binStart: number
        binEnd: number
        count: number
        isAva?: boolean
        isPlayer?: boolean
        isAverage?: boolean
    }

    const MAX_BINS = 18
    const BIN_STEPS = [10, 20, 25, 30, 40, 50, 60, 75, 100]
    const BAR_START_DELAY_MS = 200
    const BAR_STEP_DELAY_MS = 80

    const {
        distribution,
        avasScore,
        playerScore,
        averageScore,
    }: {
        distribution: ScoreCount[]
        avasScore: number | null
        playerScore: number | null
        averageScore: number | null
    } = $props()

    const getBinSize = (maxScore: number) => {
        for (const step of BIN_STEPS) {
            if (Math.floor(maxScore / step) + 1 <= MAX_BINS) {
                return step
            }
        }
        return Math.ceil((maxScore + 1) / MAX_BINS / 10) * 10
    }

    const getDelayStyle = (index: number) =>
        `transition-delay: ${BAR_START_DELAY_MS + index * BAR_STEP_DELAY_MS}ms;`

    const histogram: Bin[] = $derived.by(() => {
        if (distribution.length === 0) {
            return []
        }

        const maxScore = Math.max(
            distribution.at(-1)!.score,
            avasScore ?? 0,
            playerScore ?? 0,
            averageScore ?? 0
        )

        const binSize = getBinSize(maxScore)
        const getBinIndex = (score: number) => Math.floor(score / binSize)

        const bins: Bin[] = Array.from(
            { length: getBinIndex(maxScore) + 1 },
            (_, i) => ({
                binStart: i * binSize,
                binEnd: (i + 1) * binSize,
                count: 0,
            })
        )

        for (const { score, count } of distribution) {
            bins[getBinIndex(score)].count += count
        }

        if (avasScore !== null) {
            bins[getBinIndex(avasScore)].isAva = true
        }

        if (playerScore !== null) {
            bins[getBinIndex(playerScore)].isPlayer = true
        }

        if (averageScore !== null) {
            bins[getBinIndex(averageScore)].isAverage = true
        }

        return bins
    })

    const topCount = $derived(
        Math.max(1, ...histogram.map(({ count }) => count))
    )

    const maxBinEnd = $derived(histogram.at(-1)?.binEnd ?? 0)

    const playerBin = $derived(histogram.findIndex((bin) => bin.isPlayer))
    const avaBin = $derived(histogram.findIndex((bin) => bin.isAva))
    const averageBin = $derived(histogram.findIndex((bin) => bin.isAverage))
    const hasPlayer = $derived(playerBin >= 0)
    const hasAva = $derived(avaBin >= 0)
    const hasAverage = $derived(averageBin >= 0)
    const sameBin = $derived(hasPlayer && hasAva && playerBin === avaBin)
    const staggered = $derived(
        hasPlayer && hasAva && Math.abs(playerBin - avaBin) <= 2
    )
    const edgeClass = (index: number) =>
        index === 0 ? "edge-start" : index === histogram.length - 1 ? "edge-end" : ""
</script>

<figure class="chart">
    {#if histogram.length > 0}
        <div class="grid" style:--bins={histogram.length}>
            {#if hasPlayer || hasAva}
                {#if staggered}
                    <div
                        class="marker-cell {edgeClass(playerBin)}"
                        class:stacked={sameBin}
                        style:grid-column={playerBin + 1}
                        style:grid-row={1}
                    >
                        <span class="marker-label player-label">You</span>
                        {#if !sameBin}
                            <span class="stem player-stem"></span>
                        {/if}
                    </div>

                    {#if !sameBin}
                        <div
                            class="marker-cell"
                            style:grid-column={playerBin + 1}
                            style:grid-row={2}
                        >
                            <span class="stem player-stem full"></span>
                        </div>
                    {/if}

                    <div
                        class="marker-cell {edgeClass(avaBin)}"
                        style:grid-column={avaBin + 1}
                        style:grid-row={2}
                    >
                        <span class="marker-label ava-label">Ava</span>
                        <span class="stem ava-stem"></span>
                    </div>
                {:else}
                    {#if hasPlayer}
                        <div
                            class="marker-cell {edgeClass(playerBin)}"
                            style:grid-column={playerBin + 1}
                            style:grid-row={1}
                        >
                            <span class="marker-label player-label">You</span>
                            <span class="stem player-stem"></span>
                        </div>
                    {/if}
                    {#if hasAva}
                        <div
                            class="marker-cell {edgeClass(avaBin)}"
                            style:grid-column={avaBin + 1}
                            style:grid-row={1}
                        >
                            <span class="marker-label ava-label">Ava</span>
                            <span class="stem ava-stem"></span>
                        </div>
                    {/if}
                {/if}
            {/if}

            {#each histogram as bin, index (bin.binStart)}
                {@const heightRatio = bin.count / topCount}
                <div
                    in:fade
                    class="column"
                    style:grid-column={index + 1}
                    style:grid-row={staggered ? 3 : hasPlayer || hasAva ? 2 : 1}
                >
                    {#if bin.isPlayer || bin.isAva}
                        <div
                            class="leader"
                            class:player-stem={bin.isPlayer && !bin.isAva}
                            class:ava-stem={bin.isAva}
                        ></div>
                    {/if}
                    <div
                        class="bar"
                        class:player={bin.isPlayer}
                        class:ava={bin.isAva}
                        class:average={bin.isAverage}
                        style="--height: {heightRatio * 100}%; {getDelayStyle(index)}"
                    ></div>
                </div>
            {/each}
        </div>

        <figcaption class="bottom-grid" style:--bins={histogram.length} aria-hidden="true">
            <span class="axis-start">0</span>
            {#if hasAverage}
                <div
                    class="marker-cell {edgeClass(averageBin)}"
                    style:grid-column={averageBin + 1}
                    style:grid-row={1}
                >
                    <span class="stem ava-stem"></span>
                    <span class="marker-label average-label">Average</span>
                </div>
            {/if}
            <span class="axis-end">{maxBinEnd}</span>
        </figcaption>
    {/if}
</figure>

<style>
    .chart {
        display: flex;
        flex-direction: column;
    }

    .grid,
    .bottom-grid {
        display: grid;
        grid-template-columns: repeat(var(--bins), minmax(0, 1fr));
        column-gap: var(--space-1);
        inline-size: 100%;
    }

    .grid {
        border-block-end: var(--border-width) solid var(--color-border);
    }

    .bottom-grid {
        font-variant-numeric: tabular-nums;
    }

    .axis-start {
        grid-column: 1;
        grid-row: 1;
        justify-self: start;
        padding-block-start: var(--space-1);
    }

    .axis-end {
        grid-column: -2 / -1;
        grid-row: 1;
        justify-self: end;
        padding-block-start: var(--space-1);
    }

    .marker-cell {
        display: flex;
        flex-direction: column;
        align-items: center;
        min-inline-size: 0;

        &.stacked {
            margin-block-end: var(--space-1);
        }
    }

    .marker-label {
        padding-inline: var(--space-1);
        line-height: 1.25;
        white-space: nowrap;
    }

    .edge-start .marker-label {
        align-self: flex-start;
    }

    .edge-end .marker-label {
        align-self: flex-end;
    }

    .stem {
        inline-size: var(--border-width);
        block-size: var(--space-2);
    }

    .stem.full {
        flex: 1;
        block-size: auto;
    }

    .player-stem {
        background-color: var(--color-muted);
    }

    .ava-stem {
        background-color: var(--color-foreground);
    }

    .column {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        align-items: center;
        inline-size: 100%;
        block-size: 12rem;
    }

    .leader {
        flex: 1;
        inline-size: var(--border-width);
        min-block-size: 0;
    }

    .bar {
        inline-size: 100%;
        block-size: var(--height);
        transition: block-size var(--duration-slow) var(--ease-out);
    }

    @starting-style {
        .bar {
            block-size: 0;
        }
    }

    .bar {
        --ava-pattern: repeating-linear-gradient(
            -45deg,
            transparent 0 3px,
            var(--color-surface) 3px 4px
        );
        --average-pattern: repeating-linear-gradient(
            45deg,
            transparent 0 5px,
            var(--color-surface) 5px 8px
        );

        background-color: var(--color-foreground);

        &.player {
            background-color: var(--color-muted);
        }

        &.average {
            background-image: var(--average-pattern);
        }

        &.ava {
            background-image: var(--ava-pattern);
        }
    }

    .bar.ava.average {
        background-image: var(--ava-pattern), var(--average-pattern);
    }

    .ava-label,
    .player-label {
        color: var(--color-surface);
    }

    .ava-label {
        background-color: var(--color-foreground);
    }

    .player-label {
        background-color: var(--color-muted);
    }

    .average-label {
        border: var(--border-width) solid var(--color-border);
        background-color: var(--color-surface);
        color: var(--color-foreground);
    }
</style>
