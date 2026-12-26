<script lang="ts">
    import { fade } from "svelte/transition"
    import { pickToastWord } from "$lib/game/toastWords"
    import type { PuzzleScoreItem } from "$lib/puzzle/puzzle"
    import type { Feedback } from "$lib/puzzle/puzzleGame"

    export type PuzzleToastItem = {
        readonly id: number
        readonly feedback: Feedback
    }

    const {
        toast,
        ondismiss,
    }: {
        toast: PuzzleToastItem | null
        ondismiss: () => void
    } = $props()

    type DisplayToast = {
        readonly title: string
        readonly detail: string | null
        readonly variant: "word" | "rank-up" | "error"
    }

    const formatBreakdownItem = (word: string, { points, reason }: PuzzleScoreItem) => {
        switch (reason) {
            case "length":
                return `+${points} ${word.length} letter word`
            case "bonus":
                return `+${points} ${word.length} letter bonus word`
            case "dirty":
                return `+${points} ${word.length} letter dirty word`
            case "key word":
                return `+${points} key word`
            case "rare letter":
                return `+${points} rare letter`
            case "hint":
                return `${points} ${points === -1 ? "hint" : "hints"}`
        }
    }

    const formatFeedback = (feedback: Feedback): DisplayToast => {
        switch (feedback.type) {
            case "target":
            case "bonus":
            case "dirty":
                if (feedback.rankedUpTo) {
                    return {
                        title: "Rank up!",
                        detail: `You made it to ${feedback.rankedUpTo.name}`,
                        variant: "rank-up",
                    }
                }
                return {
                    title: `${pickToastWord(feedback.word)}! +${feedback.score.points}`,
                    detail: feedback.score.breakdown
                        .map((item) => formatBreakdownItem(feedback.word, item))
                        .join(", "),
                    variant: "word",
                }
            case "repeat":
                return { title: "Already found", detail: null, variant: "error" }
            case "short":
                return { title: "Too short", detail: null, variant: "error" }
            case "unknown":
                return { title: "Not in word list", detail: null, variant: "error" }
        }
    }

    const display = $derived(toast ? formatFeedback(toast.feedback) : null)

    $effect(() => {
        if (!toast) {
            return
        }

        const duration = display?.variant === "rank-up" ? 3500 : 2500
        const timeout = setTimeout(() => {
            ondismiss()
        }, duration)

        return () => clearTimeout(timeout)
    })
</script>

<p class="sr-only" role="status" aria-live="polite">
    {display ? [display.title, display.detail].filter(Boolean).join(". ") : ""}
</p>

{#if display}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        class="puzzle-toast"
        class:error={display.variant === "error"}
        class:rank-up={display.variant === "rank-up"}
        onclick={ondismiss}
        transition:fade={{ duration: 100 }}
    >
        <p class="title">{display.title}</p>
        {#if display.detail}
            <p class="detail">{display.detail}</p>
        {/if}
    </div>
{/if}

<style>
    .puzzle-toast {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.125rem;
        inline-size: 100%;
        block-size: 100%;
        padding: var(--space-1) var(--space-2);
        background-color: var(--color-surface);
        color: var(--color-foreground);
        text-align: center;
        line-height: 1.15;
        pointer-events: auto;
    }

    .title {
        font-size: var(--text-lg);
    }

    .detail {
        max-inline-size: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: var(--text-sm);
    }

    .rank-up .title {
        font-weight: bold;
    }

    .error {
        background-color: var(--color-foreground);
        color: var(--color-surface);
    }

    @media (width <= 37.5rem) {
        .title {
            font-size: var(--text-sm);
        }

        .detail {
            font-size: var(--text-xs);
        }
    }
</style>
