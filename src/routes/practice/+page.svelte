<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import PatronPage from "@/ui/PatronPage.svelte"
    import type { PatronTier } from "$lib/server/session"
    import PracticeForm from "@/PracticeForm.svelte"
    import { page } from "$app/state"
    import { hydrateAccount } from "$lib/account"
    import { onMount } from "svelte"

    const {
        data,
    }: {
        data: {
            tier: PatronTier | null
            fullName: string | null
            thumbUrl: string | null
            error: string | null
        }
    } = $props()

    const kickback = $derived(page.url.searchParams.get("kickback") !== null)

    onMount(() => {
        if (data.tier !== null) hydrateAccount(true)
    })
</script>

<Head title="Practice" description="Play unlimited Boggle" />

<PatronPage
    title="Practice"
    tier={data.tier}
    fullName={data.fullName}
    thumbUrl={data.thumbUrl}
    {kickback}
    featureAction="play practice games"
    featureNoun="Practice games"
>
    <PracticeForm />
</PatronPage>
