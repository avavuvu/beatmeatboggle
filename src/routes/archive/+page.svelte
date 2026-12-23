<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import PatronPage from "@/ui/PatronPage.svelte"
    import type { PatronTier } from "$lib/server/session"
    import Dates from "@/Dates.svelte"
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
            dates: string[]
            playedDates: string[]
            error: string | null
        }
    } = $props()

    const kickback = $derived(page.url.searchParams.get("kickback") !== null)

    let pastGames: Record<string, boolean> = $state({})

    const readPastGames = () => {
        for (const [key, item] of Object.entries(localStorage)) {
            if (key.startsWith("boggle_") && key !== "boggle_settings") {
                const itemData = JSON.parse(item)
                const date = key.replace("boggle_", "")

                pastGames[date] = pastGames[date] || itemData.gameOver
            }
        }
    }

    onMount(async () => {
        for (const date of data.playedDates) pastGames[date] = true
        readPastGames()
        if (data.tier !== null) await hydrateAccount(true)
    })
</script>

<Head title="Archive" description="Past puzzles from Beat Me at Boggle" />

<PatronPage
    title="Archive"
    tier={data.tier}
    fullName={data.fullName}
    thumbUrl={data.thumbUrl}
    {kickback}
    featureAction="view past puzzles"
    featureNoun="Past puzzles"
>
    <Dates {pastGames} dates={data.dates} paid={data.tier === "paid"} />
</PatronPage>
