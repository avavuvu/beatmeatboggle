<script lang="ts">
    import { page } from "$app/state"
    import Head from "@/styling/Head.svelte"
    import Puzzle from "@/puzzle/Puzzle.svelte"
    import PuzzlePicker from "@/puzzle/PuzzlePicker.svelte"
    import type { Puzzle as PuzzleData } from "$lib/puzzle/puzzle"
    import testPuzzles from "$lib/puzzle/testPuzzles.json"

    const puzzles: ReadonlyArray<PuzzleData> = testPuzzles

    const selectedIndex = $derived.by(() => {
        const index = Number(page.url.searchParams.get("board") ?? 1) - 1
        return puzzles[index] ? index : 0
    })
    const puzzle = $derived(puzzles[selectedIndex])
</script>

<Head title="Puzzle" />

<svelte:head>
    <meta name="robots" content="noindex" />
</svelte:head>

{#key puzzle.id}
    <Puzzle {puzzle} />
{/key}

<PuzzlePicker count={puzzles.length} {selectedIndex} />
