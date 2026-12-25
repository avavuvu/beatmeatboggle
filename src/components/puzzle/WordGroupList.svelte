<script lang="ts">
    import type { WordGroup } from "$lib/puzzle/puzzle"

    const { group, blank = null }: { group: WordGroup, blank?: string | null } = $props()

    const blankCount = $derived(blank === null ? 0 : group.total - group.found.length)
    const blankStart = $derived(blank?.replace(/_+$/, "") ?? "")
    const slotCount = $derived((blank?.length ?? 0) - blankStart.length)
</script>

<ul class="word-list">
    {#each group.found as word (word)}
        <li>{word}</li>
    {/each}
    {#each { length: blankCount }, index (index)}
        <li class="blank" aria-label={blank}>
            <span aria-hidden="true">{blankStart}</span><span
                class="slots"
                style:--slot-count={slotCount}
                aria-hidden="true"
            ></span>
        </li>
    {/each}
    {#each group.bonus as word (word)}
        <li class="bonus">{word}</li>
    {/each}
    {#each group.dirty as word (word)}
        <li class="bonus dirty">{word}</li>
    {/each}
</ul>

<style>
    .word-list {
        display: flex;
        flex-wrap: wrap;
        gap: 0 var(--space-3);
        padding-block-start: var(--space-1);

        &:empty {
            display: none;
        }
    }

    .slots {
        display: inline-block;
        inline-size: calc(var(--slot-count) * 1ch);
        block-size: 1em;
        background: repeating-linear-gradient(
                to right,
                transparent 0 0.15ch,
                currentColor 0.15ch 0.85ch,
                transparent 0.85ch 1ch
            )
            left bottom / 100% 2px no-repeat;
    }

    .bonus {
        font-style: italic;
    }
</style>
