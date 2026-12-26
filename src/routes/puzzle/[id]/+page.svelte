<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import Puzzle from "@/puzzle/Puzzle.svelte"
    import type { PageData } from "./$types"

    const { data }: { data: PageData } = $props()
</script>

<Head title="Puzzle #{data.number}" />

{#key data.puzzle.id}
    <Puzzle puzzle={data.puzzle} />
{/key}
