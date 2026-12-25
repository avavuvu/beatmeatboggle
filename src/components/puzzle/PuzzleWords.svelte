<script lang="ts">
    import type { LengthGroup } from "$lib/puzzle/puzzle"
    import WordGroupList from "./WordGroupList.svelte"

    const { groups }: { groups: ReadonlyArray<LengthGroup> } = $props()
</script>

<div class="puzzle-words">
    {#each groups as group (group.length)}
        <section class="group" class:complete={group.total > 0 && group.found.length === group.total}>
            <h2>
                <span>{group.length}</span>
                {#if group.total > 0}
                    <span class="count">{group.found.length}/{group.total}</span>
                {/if}
            </h2>
            <WordGroupList {group} />
        </section>
    {/each}
</div>

<style>
    .puzzle-words {
        display: flex;
        flex-direction: column;
    }

    .group {
        padding: var(--space-3) var(--space-4);

        & + & {
            border-block-start: var(--border-width) solid var(--color-border);
        }

        &.complete h2 {
            text-decoration-line: line-through;
            text-decoration-thickness: 2px;
        }
    }

    h2 {
        display: flex;
        justify-content: space-between;
        font-weight: bold;
    }

    .count {
        font-variant-numeric: tabular-nums;
    }
</style>
