<script lang="ts">
    import type { WrappedOfferData } from "$lib/wrapped/offer"
    import { wipeDown } from "$lib/transitions"
    import { onMount } from "svelte"

    const {
        offer,
        onanswer,
    }: {
        offer: WrappedOfferData
        onanswer: (view: boolean) => void
    } = $props()

    let viewButton: HTMLButtonElement | undefined = $state()

    onMount(() => viewButton?.focus())
</script>

<div
    in:wipeDown
    role="dialog"
    aria-modal="true"
    aria-labelledby="wrapped-offer-heading"
    class="bg-surface w-full h-full overflow-y-auto flex flex-col p-2"
>
    <h2 id="wrapped-offer-heading" class="font-bold">Wrapped</h2>

    <div class="flex-1 flex flex-col justify-center gap-6 py-4">
        <p>
            You played {offer.games} {offer.games === 1 ? "game" : "games"} of Boggle this year.
            Check out your Beat Me at Boggle Wrapped to see how you did!
        </p>

        <div class="flex justify-end items-baseline gap-4">
            <button
                type="button"
                class="underline cursor-pointer"
                onclick={() => onanswer(false)}
            >
                Not now
            </button>
            <button
                bind:this={viewButton}
                type="button"
                class="border px-3 py-1 bg-foreground text-surface transition-all cursor-pointer hover:bg-surface hover:text-foreground"
                onclick={() => onanswer(true)}
            >
                See my Wrapped
            </button>
        </div>
    </div>
</div>
