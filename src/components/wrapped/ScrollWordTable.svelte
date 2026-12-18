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

<table class="w-full text-sm" style="--total: {total};" {@attach scrub}>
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
