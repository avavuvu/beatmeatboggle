<script lang="ts">
    import { tick } from "./icons/tick.svelte"
    import { logo } from "./icons/logo.svelte"

    const {
        dates,
        paid,
        pastGames,
    }: {
        dates: string[]
        paid: boolean
        pastGames: Record<string, boolean>
    } = $props()

    const monthMap: Record<string, string> = {
        "01": "January",
        "02": "February",
        "03": "March",
        "04": "April",
        "05": "May",
        "06": "June",
        "07": "July",
        "08": "August",
        "09": "September",
        "10": "October",
        "11": "November",
        "12": "December",
    } as const

    const months: Record<string, string[][]> = {}
    // svelte-ignore state_referenced_locally
    for (const parts of dates.map((date) => date.split("-"))) {
        const label = `${monthMap[parts[1]]} ${parts[0]}`
        ;(months[label] ??= []).push(parts)
    }
</script>

<div class="months cluster">
    {#each Object.entries(months) as [month, dates]}
        {@const [fy, fm] = (dates ?? [])[0]?.map(Number) ?? [0, 0]}
        {@const firstDayOffset = (new Date(fy, fm - 1, 1).getDay() + 6) % 7}
        <div class="month">
            <h3>{month}</h3>
            <div class="weekdays">
                {#each ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as day}
                    <span>{day}</span>
                {/each}
            </div>
            <ul class="days">
                {#each dates ?? [] as date}
                    {@const isoKey = date.join("-")}
                    {@const [year, month, day] = date.map(Number)}
                    {@const col =
                        ((new Date(year, month - 1, day).getDay() + 6) % 7) + 1}
                    {@const row = Math.ceil((day + firstDayOffset) / 7)}
                    <li
                        style:grid-column-start={col}
                        style:grid-row-start={row}
                    >
                        <svelte:element
                            this={paid ? "a" : "span"}
                            href="/archive/{isoKey}"
                        >
                            {#if pastGames[isoKey] !== undefined}
                                {@const hasFinishedGame = pastGames[isoKey]}
                                <span class="mark">
                                    {#if hasFinishedGame}
                                        {@render tick()}
                                    {:else}
                                        {@render logo()}
                                    {/if}
                                </span>
                            {:else}
                                {date[2]}
                            {/if}
                        </svelte:element>
                    </li>
                {/each}
            </ul>
        </div>
    {/each}
</div>

<style>
    .months {
        --cluster-justify: center;
        --cluster-align: stretch;
        --cluster-space: var(--space-2);
    }

    .month {
        inline-size: 20rem;
        border: var(--border-width) solid var(--color-border);
        padding: var(--space-2);

        & h3 {
            inline-size: 100%;
            margin-block-end: var(--space-1);
            border-block-end: var(--border-width) solid var(--color-border);
            font-weight: normal;
        }
    }

    .weekdays,
    .days {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
    }

    .weekdays {
        font-weight: bold;
        text-align: center;
    }

    .days :is(a, span) {
        display: grid;
        place-items: center;
        aspect-ratio: 1;
    }

    .days a {
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);

        &:hover,
        &:focus-visible {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }

    .mark {
        display: inline-block;
        inline-size: var(--space-4);
        block-size: var(--space-4);
    }
</style>
