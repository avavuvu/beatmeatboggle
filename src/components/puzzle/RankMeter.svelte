<script lang="ts">
    import type { Rank } from "$lib/puzzle/puzzle"

    const {
        ranks,
        score,
        rankIndex,
    }: {
        ranks: ReadonlyArray<Rank>
        score: number
        rankIndex: number
    } = $props()
</script>

<div class="rank-meter">
    <p class="rank-line">
        <span>{ranks[rankIndex]?.name ?? ""}</span>
        <span class="score">{score}</span>
    </p>
    <ol class="track">
        {#each ranks as rank, index (rank.name)}
            <li
                class="step"
                class:reached={index <= rankIndex}
                class:current={index === rankIndex}
                title="{rank.name}: {rank.points}"
            >
                <span class="sr-only">{rank.name}</span>
            </li>
        {/each}
    </ol>
</div>

<style>
    .rank-meter {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
    }

    .rank-line {
        display: flex;
        justify-content: space-between;
        gap: var(--space-4);
    }

    .score {
        font-variant-numeric: tabular-nums;
    }

    .track {
        position: relative;
        display: flex;
        justify-content: space-between;
        align-items: center;
        block-size: var(--space-4);

        &::before {
            content: "";
            position: absolute;
            inset-inline: 0;
            inset-block-start: 50%;
            block-size: 2px;
            translate: 0 -50%;
            background-color: var(--color-foreground);
        }
    }

    .step {
        position: relative;
        inline-size: var(--space-3);
        aspect-ratio: 1;
        border: 2px solid var(--color-foreground);
        background-color: var(--color-surface);
        transition:
            inline-size var(--duration) var(--ease-spring),
            background-color var(--duration) var(--ease-out);

        &.reached {
            background-color: var(--color-foreground);
        }

        &.current {
            inline-size: var(--space-4);
        }
    }
</style>
