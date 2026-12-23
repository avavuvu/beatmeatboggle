<script lang="ts">
    import type { WrappedOfferData } from "$lib/wrapped/offer"
    import { onMount } from "svelte"
    import Sheet from "../ui/Sheet.svelte"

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

<Sheet title="Wrapped" dialog>
    <p>
        You played {offer.games} {offer.games === 1 ? "game" : "games"} of Boggle this year.
        Check out your Beat Me at Boggle Wrapped to see how you did!
    </p>

    {#snippet actions()}
        <button type="button" class="link" onclick={() => onanswer(false)}>
            Not now
        </button>
        <button
            bind:this={viewButton}
            type="button"
            class="button primary"
            onclick={() => onanswer(true)}
        >
            See my Wrapped
        </button>
    {/snippet}
</Sheet>
