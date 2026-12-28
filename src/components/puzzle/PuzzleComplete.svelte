<script lang="ts">
    import { onMount } from "svelte"
    import { fade } from "svelte/transition"
    import JSConfetti from "js-confetti"
    import { contactEmail } from "$lib/constants"
    import type { BonusGoal } from "$lib/puzzle/puzzle"

    const {
        percent,
        bonusGoal,
        shouldCelebrate = false,
        onreview,
    }: {
        percent: number
        bonusGoal: BonusGoal | null
        shouldCelebrate?: boolean
        onreview: () => void
    } = $props()

    const feedbackHref = `mailto:${contactEmail}?subject=${encodeURIComponent("Puzzle Beta Feedback")}`

    onMount(() => {
        if (!shouldCelebrate) {
            return
        }

        const confetti = new JSConfetti()
        confetti.addConfetti({ confettiRadius: 6 })

        return () => confetti.destroyCanvas()
    })
</script>

<div class="complete" transition:fade={{ duration: 150 }}>
    <div class="body flow">
        <h2>Congratulations!</h2>
        <p>
            You found every word and finished with {percent}%.
        </p>
        {#if bonusGoal}
            <p>
                {bonusGoal.wordsNeeded} more bonus {bonusGoal.wordsNeeded === 1 ? "word" : "words"} for {bonusGoal.percent}%.
            </p>
        {/if}
        <p>
            <button type="button" class="link" onclick={onreview}>
                {bonusGoal ? "Find bonus words" : "View words"}
            </button>
        </p>
    </div>

    <div class="choice-bar">
        <a href="/puzzle">Play more puzzles</a>
        <a href={feedbackHref}>Give me feedback</a>
    </div>
</div>

<style>
    .complete {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        inline-size: 100%;
        block-size: 100%;
        background-color: var(--color-surface);
        color: var(--color-foreground);
    }

    .body {
        display: flex;
        flex: 1;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: var(--space-4);
        text-align: center;
    }

    h2 {
        font-weight: bold;
    }
</style>
