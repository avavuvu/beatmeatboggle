<script lang="ts">
    import type { RecentRecord } from "$lib/constants"
    import { wipeDown } from "$lib/transitions"
    import { onMount } from "svelte"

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

<div
    in:wipeDown
    role="dialog"
    aria-modal="true"
    aria-labelledby="hard-mode-offer-heading"
    class="bg-surface w-full h-full overflow-y-auto flex flex-col p-2"
>
    <h2 id="hard-mode-offer-heading" class="font-bold">Hard mode</h2>

    <div class="flex-1 flex flex-col justify-center gap-6 py-4">
        <p>
            You are an exceptional Boggler. You've beaten me at Boggle {record.wins} of your last {record.attempts}
            attempts, would you like to enable hard mode?
        </p>
        <p>In hard mode, only words with four or more letters are accepted.</p>

        <div class="flex justify-end items-baseline gap-4">
            <button
                type="button"
                class="underline cursor-pointer"
                onclick={() => onanswer(false)}
            >
                No thanks
            </button>
            <button
                bind:this={enableButton}
                type="button"
                class="border px-3 py-1 bg-foreground text-surface transition-all cursor-pointer hover:bg-surface hover:text-foreground"
                onclick={() => onanswer(true)}
            >
                Enable hard mode
            </button>
        </div>
    </div>
</div>
