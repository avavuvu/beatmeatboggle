<script lang="ts">
    import toaster, { type Toast } from "$lib/Toaster.svelte"
    import { fade } from "svelte/transition"

    let latestToast: Toast | undefined = $state()

    let timeOut: ReturnType<typeof setTimeout>

    $effect(() => {
        latestToast = toaster.toasts.at(-1)
        toaster.showToast = true

        clearTimeout(timeOut)

        timeOut = setTimeout(() => {
            toaster.showToast = false
        }, 3000)
    })
</script>

<p class="sr-only" role="status" aria-live="polite">
    {latestToast ? latestToast.content.join(". ") : ""}
</p>

{#if toaster.showToast && latestToast}
    {@const { content, type } = latestToast}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
        onclick={() => (toaster.showToast = false)}
        class:word={type === "word"}
        class:error={type === "error"}
        transition:fade={{ duration: 100 }}
        class="toast"
    >
        <h1>
            {content[0]}
        </h1>
        {#each content.slice(1) as line}
            <p>
                {line}
            </p>
        {/each}
    </div>
{/if}

<style>
    .toast {
        inline-size: 100%;
        block-size: 100%;
        padding: var(--space-2);
        background-color: var(--color-surface);
        color: var(--color-foreground);

        & h1 {
            font-weight: normal;
            text-align: center;
        }

        &.word > h1 {
            font-size: var(--text-xl);
        }

        &.error {
            background-color: var(--color-foreground);
            color: var(--color-surface);
            font-size: var(--text-lg);
        }

        @media (width <= 37.5rem) {
            &.word > h1 {
                font-size: var(--text-lg);
            }

            &.word > p {
                font-size: var(--text-sm);
            }

            &.error {
                font-size: var(--text-base);
            }
        }
    }
</style>
