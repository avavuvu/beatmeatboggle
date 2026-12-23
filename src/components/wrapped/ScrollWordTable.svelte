<script lang="ts">
    import { scrub } from "$lib/wrapped/scroll"

    const ROW_STEP_MS = 100
    const ROW_MS = 500

    const {
        headers,
        rows,
        ranked = true,
    }: {
        headers: string[]
        rows: Array<Array<string | number>>
        ranked?: boolean
    } = $props()

    const total = $derived(ROW_STEP_MS * Math.max(0, rows.length - 1) + ROW_MS)
</script>

<table style="--total: {total};" {@attach scrub}>
    <thead>
        <tr>
            {#if ranked}
                <th></th>
            {/if}
            {#each headers as header}
                <th>{header}</th>
            {/each}
        </tr>
    </thead>
    <tbody>
        {#each rows as row, index}
            <tr style="--start: {index * ROW_STEP_MS};">
                {#if ranked}
                    <td>{index + 1}</td>
                {/if}
                {#each row as cell}
                    <td>{cell}</td>
                {/each}
            </tr>
        {/each}
    </tbody>
</table>

<style>
    table {
        inline-size: 100%;
        font-size: var(--text-sm);
    }

    th,
    td {
        padding: var(--space-1) var(--space-2) var(--space-1) 0;
        text-align: start;
        vertical-align: top;
    }

    th:nth-child(n + 3),
    td:nth-child(n + 3) {
        text-align: end;
    }

    tbody tr {
        animation: appear var(--duration-slow) var(--ease-out) both paused;
        animation-delay: calc(-1ms * clamp(0, var(--p) * var(--total) - var(--start), 499));
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }
</style>
