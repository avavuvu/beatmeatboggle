<script lang="ts">
    import { getLevelIndex, PERCENT_LEVELS } from "$lib/puzzle/puzzle"

    const {
        percent,
        bonusFound,
        bonusTotal,
    }: {
        percent: number
        bonusFound: number
        bonusTotal: number
    } = $props()

    const levelIndex = $derived(getLevelIndex(percent))
</script>

<div class="meter">
    <p class="line">
        <span>{percent}%</span>
        <span>bonus {bonusFound}/{bonusTotal}</span>
    </p>
    <ol class="track">
        {#each PERCENT_LEVELS as level, index (level)}
            <li
                class="step"
                class:reached={index <= levelIndex}
                class:current={index === levelIndex}
                title="{level}%"
            >
                <span class="sr-only">{level}%</span>
            </li>
        {/each}
    </ol>
</div>

<style>
    .meter {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
    }

    .line {
        display: flex;
        justify-content: space-between;
        gap: var(--space-4);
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
