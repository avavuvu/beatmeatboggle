<script lang="ts">
    import { browser } from "$app/environment"
    import Head from "@/styling/Head.svelte"
    import PageShell from "@/ui/PageShell.svelte"
    import SiteLinks from "@/SiteLinks.svelte"
    import PuzzleLogo from "@/puzzle/PuzzleLogo.svelte"
    import { getRankName, isPerfectionist } from "$lib/puzzle/puzzle"
    import { isPuzzleComplete, type Progress } from "$lib/puzzle/puzzleGame"
    import { getIndexedPuzzles } from "$lib/puzzle/puzzles"
    import { loadProgress } from "$lib/puzzle/storage"

    const items = getIndexedPuzzles()

    const getSummary = (progress: Progress | null, index: number) => {
        const { puzzle } = items[index]
        if (!progress) {
            return {
                found: 0,
                total: puzzle.targets.length,
                started: false,
                complete: false,
                rankName: null as string | null,
            }
        }

        const started =
            progress.foundTargets.length > 0 ||
            progress.foundBonus.length > 0 ||
            progress.foundDirty.length > 0

        return {
            found: progress.foundTargets.length,
            total: puzzle.targets.length,
            started,
            complete: isPuzzleComplete(puzzle, progress),
            perfectionist: isPerfectionist(puzzle, progress),
            rankName: started ? getRankName(puzzle, progress) : null,
        }
    }

    const summaries = $derived(
        items.map((item, index) =>
            getSummary(browser ? loadProgress(item.puzzle.id) : null, index)
        )
    )

    const completedCount = $derived(summaries.filter((summary) => summary.complete).length)
</script>

<Head title="Puzzle" />

<div class="index">
    <div class="logo">
        <PuzzleLogo canAnimate />
    </div>

    <PageShell title="Puzzles ({completedCount}/{items.length})">
        <div class="flow">
            <p>
                <strong>Boggle Puzzle</strong> is a new Boggle-inspired gamemode for BM@B.
            </p>

            <p>
                Rather than a time-scramble against me, the only goal is finding every word, and the only timer is your mind.
            </p>

            <p>
                If you want to give me any feedback (including a better name!) please email me at <a class="link"  href="mailto:hello@avavu.au">hello@avavu.au</a>
            </p>

            <br/>
        </div>

        <ol class="grid">
            {#each items as item, index (item.puzzle.id)}
                {@const summary = summaries[index]}
                <li>
                    <a
                        class="card"
                        class:complete={summary.complete}
                        href="/puzzle/{item.slug}"
                    >
                        <span class="number">#{item.number}</span>
                        <span class="progress">{summary.found}/{summary.total}</span>
                        <span class="status">
                            {#if summary.perfectionist}
                                {summary.rankName}
                            {:else if summary.complete}
                                complete
                            {:else if summary.rankName}
                                {summary.rankName}
                            {:else}
                                not started
                            {/if}
                        </span>
                    </a>
                </li>
            {/each}
        </ol>
    </PageShell>

    <footer class="page">
        <SiteLinks />
    </footer>
</div>

<style>
    .index {
        padding-block-start: var(--space-6);
    }

    .logo {
        inline-size: min(100%, 16rem);
        margin-inline: auto;
        padding-inline: var(--space-4);
    }

    .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
        gap: var(--space-3);
        font-variant-numeric: tabular-nums;
    }

    .card {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
        border: var(--border-width) solid var(--color-border);
        padding: var(--space-3);
        background-color: var(--color-surface);
        color: var(--color-foreground);
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);

        &:hover,
        &:focus-visible {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }

        &.complete {
            background-color: var(--color-foreground);
            color: var(--color-surface);

            &:hover,
            &:focus-visible {
                background-color: var(--color-surface);
                color: var(--color-foreground);
            }
        }
    }

    .number {
        font-weight: bold;
    }

    .status {
        font-style: italic;
    }
</style>
