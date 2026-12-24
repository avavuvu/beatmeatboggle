<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import Stats from "@/stats/Stats.svelte"
    import type { PageData } from "./$types"
    import { page } from "$app/state"

    const { data }: { data: PageData } = $props()

    const kickback = $derived(page.url.searchParams.get("kickback") !== null)
</script>

<Head title="Yesterday's Stats" />

<div class="page" data-width="prose">
    <header class="page-header">
        <h1>Yesterday's Stats</h1>
        <a href="/" class="link">Return Home</a>
    </header>

    <main class="stack">
        {#if kickback}
            <div class="panel">
                <p>Only subscribers can access past stats.</p>
            </div>
        {/if}

        <Stats {data} />
    </main>
</div>
