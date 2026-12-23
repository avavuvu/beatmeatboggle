<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import Stats from "@/stats/Stats.svelte"
    import type { PageData } from "./$types"
    import { formatDateKey } from "$lib/dates"

    const { data }: { data: PageData } = $props()

    const dateFormatted = $derived(formatDateKey(data.dateKey))
</script>

<Head title={`Stats for ${dateFormatted}`} />

<div class="page" data-width="prose">
    <header class="page-header">
        <h1>Stats for {dateFormatted}</h1>
        <a href="/" class="link">Return Home</a>
    </header>

    <main class="panel">
        <Stats {data} />
    </main>
</div>
