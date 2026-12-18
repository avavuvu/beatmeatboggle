<script lang="ts">
    import { scrub } from "$lib/wrapped/scroll"

    const ROW_STEP_MS = 100
    const ROW_MS = 500

    const {
        headers,
        rows,
    }: {
        headers: string[]
        rows: Array<Array<string | number>>
    } = $props()

    const total = $derived(ROW_STEP_MS * Math.max(0, rows.length - 1) + ROW_MS)
</script>

<table class="w-full text-sm" style="--total: {total};" {@attach scrub}>
    <thead>
        <tr>
            <th></th>
            {#each headers as header}
                <th>{header}</th>
            {/each}
        </tr>
    </thead>
    <tbody>
        {#each rows as row, index}
            <tr style="--start: {index * ROW_STEP_MS};">
                <td>{index + 1}</td>
                {#each row as cell}
                    <td>{cell}</td>
                {/each}
            </tr>
        {/each}
    </tbody>
</table>

<style>
    th,
    td {
        padding: 0.25em 0.5em 0.25em 0;
        text-align: left;
        vertical-align: top;
    }

    th:nth-child(n + 3),
    td:nth-child(n + 3) {
        text-align: right;
    }

    tbody tr {
        animation: appear 500ms ease-out both paused;
        animation-delay: calc(-1ms * clamp(0, var(--p) * var(--total) - var(--start), 499));
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }
</style>
