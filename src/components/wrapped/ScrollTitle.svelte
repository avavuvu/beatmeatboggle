<script lang="ts">
    import { scrubOver } from "$lib/wrapped/scroll"

    const LETTER_STEP_MS = 120
    const LETTER_MS = 350

    const { text, detail = null }: { text: string; detail?: string | null } = $props()

    const tilt = (index: number) => (((index * 37 + 17) % 73) - 36)

    const words = $derived.by(() => {
        let index = 0
        return text.split(" ").map((word) =>
            [...word].map((char) => {
                const step = index++
                return { char, step, rotation: tilt(step) }
            })
        )
    })

    const letterCount = $derived(words.reduce((total, word) => total + word.length, 0))
    const longestWord = $derived(Math.max(1, ...words.map((word) => word.length)))
    const total = $derived(
        Math.max(1, (letterCount - 1) * LETTER_STEP_MS + LETTER_MS + (detail ? LETTER_MS : 0))
    )
</script>

<div
    class="floating-title"
    style="--total: {total}; --longest: {longestWord};"
    {@attach scrubOver(0.55, 0.9)}
>
    <h2 class="headline" aria-label={text}>
        {#each words as word, wordIndex}
            <span class="word" aria-hidden="true">
                {#each word as { char, step, rotation }}
                    <span
                        class="letter"
                        style="--r: {rotation}deg; --start: {step * LETTER_STEP_MS};"
                    >{char}</span>
                {/each}
            </span>{#if wordIndex < words.length - 1}{" "}{/if}
        {/each}
    </h2>
    {#if detail}
        <p class="detail" style="--start: {letterCount * LETTER_STEP_MS};">{detail}</p>
    {/if}
</div>

<style>
    .floating-title {
        position: relative;
        container-type: inline-size;
        margin-block-start: 40vh;
        text-align: center;
        user-select: none;
    }

    .headline {
        font-family: var(--font-body);
        font-weight: normal;
        font-size: min(5.5rem, 15cqw, calc(96cqw / (var(--longest) * 0.64)));
        line-height: 1.1;
        color: var(--color-foreground);
        -webkit-text-stroke: 0.16em var(--color-surface);
        paint-order: stroke fill;
    }

    .word {
        display: inline-block;
        white-space: nowrap;
    }

    .letter {
        display: inline-block;
        animation: letter-in 350ms var(--ease-spring) paused both;
        animation-delay: calc(-1ms * clamp(0, var(--p) * var(--total) - var(--start), 349));
    }

    .detail {
        margin-block-start: var(--space-3);
        font-size: clamp(1.1rem, 3.5cqw, 1.5rem);
        line-height: 1.4;
        color: var(--color-foreground);
        -webkit-text-stroke: 0.28em var(--color-surface);
        paint-order: stroke fill;
        animation: detail-in 350ms var(--ease-out) paused both;
        animation-delay: calc(-1ms * clamp(0, var(--p) * var(--total) - var(--start), 349));
    }

    @keyframes letter-in {
        0% {
            opacity: 0;
            transform: rotate(var(--r));
        }
        25% {
            opacity: 1;
            transform: rotate(var(--r));
        }
        100% {
            opacity: 1;
            transform: rotate(0deg);
        }
    }

    @keyframes detail-in {
        from {
            opacity: 0;
        }
    }
</style>
