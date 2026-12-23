<script lang="ts">
    import type { Place } from "$lib/wrapped/types"
    import { scrub } from "$lib/wrapped/scroll"
    import { placeName } from "$lib/wrapped/places"

    const ROW_STEP_MS = 100
    const ROW_MS = 500

    const { places, title }: { places: Place[], title: "Country" | "City" } = $props()

    const total = $derived(ROW_STEP_MS * (places.length - 1) + ROW_MS)
</script>

<table style="--total: {total};" {@attach scrub}>
    <thead>
        <tr>
            <th></th>
            <th>{title}</th>
            <th>Games</th>
            <th>Count</th>
            <th>%</th>
        </tr>
    </thead>
    <tbody>
        {#each places as place, index (place.city ?? place.country)}
            <tr style="--start: {index * ROW_STEP_MS};">
                <td>{index + 1}</td>
                <td>{placeName(place)}</td>
                <td>{place.games.toLocaleString()}</td>
                <td>{place.players.toLocaleString()}</td>
                <td>{place.averagePercentile}</td>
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
