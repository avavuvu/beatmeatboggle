<script lang="ts">
    import type { Snippet } from "svelte"
    import { onMount } from "svelte"
    import { page } from "$app/state"
    import Head from "@/styling/Head.svelte"
    import PuzzleGate from "@/puzzle/PuzzleGate.svelte"
    import { getStoredAccount, hydrateAccount } from "$lib/account"
    import { hasStoredPasscodeAccess, tryUnlockWithPasscode } from "$lib/puzzle/access"
    import type { LayoutData } from "./$types"

    const { data, children }: { data: LayoutData, children: Snippet } = $props()

    let unlockedByPasscode = $state(hasStoredPasscodeAccess())
    let clientPaid = $state(getStoredAccount()?.tier === "paid")

    const hasAccess = $derived(data.tier === "paid" || clientPaid || unlockedByPasscode)

    onMount(async () => {
        const codeParam = page.url.searchParams.get("code")
        if (codeParam && tryUnlockWithPasscode(codeParam)) {
            unlockedByPasscode = true
        }

        if (!hasAccess) {
            const account = await hydrateAccount(data.tier !== null)
            if (account?.tier === "paid") {
                clientPaid = true
            }
        }
    })
</script>

<svelte:head>
    <meta name="robots" content="noindex" />
</svelte:head>

<div data-mode="puzzle">
    {#if hasAccess}
        {@render children()}
    {:else}
        <Head title="Puzzle Beta" />
        <PuzzleGate tier={data.tier} onunlock={() => (unlockedByPasscode = true)} />
    {/if}
</div>
