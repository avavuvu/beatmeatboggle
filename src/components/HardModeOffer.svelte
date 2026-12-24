<script lang="ts">
    import type { RecentRecord } from "$lib/constants"
    import { onMount } from "svelte"
    import Sheet from "./ui/Sheet.svelte"

    const {
        record,
        onanswer,
    }: {
        record: RecentRecord
        onanswer: (enable: boolean) => void
    } = $props()

    let enableButton: HTMLButtonElement | undefined = $state()

    onMount(() => enableButton?.focus())
</script>

<Sheet title="Hard mode" dialog>
    <p>
        You are an exceptional Boggler. You've beaten me at Boggle {record.wins} of your last {record.attempts}
        attempts, would you like to enable hard mode?
    </p>
    <p>
        In hard mode, only words with four or more letters are accepted and
        unique word bonuses are distributed fairly.
    </p>

    {#snippet actions()}
        <button type="button" class="link" onclick={() => onanswer(false)}>
            No thanks
        </button>
        <button
            bind:this={enableButton}
            type="button"
            class="button primary"
            onclick={() => onanswer(true)}
        >
            Enable hard mode
        </button>
    {/snippet}
</Sheet>
