<script lang="ts">
    const { members }: { members: Record<number, string[]> } = $props()

    const tiers = $derived(
        Object.entries(members)
            .map(([cents, names]) => [Number(cents), names] as const)
            .toSorted(([a], [b]) => a - b)
    )
</script>

{#if tiers.length > 0}
    <h2>Beat Me at Boggle is brought to you by:</h2>
    <p>
        I do not run ads on Beat Me at Boggle.
        <a
            href="https://www.patreon.com/2722716/join"
            target="_blank"
            rel="noopener">Please consider supporting me if you like my work</a
        >.
    </p>
    {#each tiers as [cents, names]}
        {#if cents > 1}
            {#if cents > 999}
                <h3>Extra special people</h3>
            {/if}
            <ul class="cluster">
                {#each names as name}
                    <li>{name}</li>
                {/each}
            </ul>
        {/if}
    {/each}
{/if}

<style>
    h3 {
        text-align: center;
    }

    ul {
        --cluster-justify: center;
        --cluster-space: var(--space-1) 4ch;
        list-style-type: disc;
    }
</style>
