<script module lang="ts">
    export type DateOutcome = "won" | "played" | "in-progress"
</script>

<script lang="ts">
    import { tick } from "./icons/tick.svelte"
    import { logo } from "./icons/logo.svelte"

    const MONTH_NAMES = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ] as const

    const {
        year,
        month,
        availableDates,
        today,
        paid,
        outcomes,
        fullMonth = false,
    }: {
        year: number
        month: number
        availableDates: string[]
        today: string
        paid: boolean
        outcomes: Record<string, DateOutcome>
        fullMonth?: boolean
    } = $props()

    const monthPrefix = $derived(
        `${year}-${String(month).padStart(2, "0")}`
    )
    const label = $derived(`${MONTH_NAMES[month - 1]} ${year}`)
    const available = $derived(new Set(availableDates))

    const firstDayOffset = $derived(
        (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7
    )

    const daysInMonth = $derived(
        new Date(Date.UTC(year, month, 0)).getUTCDate()
    )

    const trailingEmpty = $derived(
        fullMonth
            ? (7 - ((firstDayOffset + daysInMonth) % 7)) % 7
            : 0
    )

    const days = $derived.by(() => {
        const dayNumbers = fullMonth
            ? Array.from({ length: daysInMonth }, (_, index) => index + 1)
            : availableDates
                  .map((date) => Number(date.slice(8, 10)))
                  .sort((a, b) => a - b)

        return dayNumbers.map((dayNumber) => {
            const dayText = String(dayNumber).padStart(2, "0")
            const isoKey = `${monthPrefix}-${dayText}`
            const index = dayNumber - 1
            const col = ((firstDayOffset + index) % 7) + 1
            const row = Math.floor((firstDayOffset + index) / 7) + 1
            const isToday = isoKey === today
            const isFuture = isoKey > today
            const isUnavailable = !isToday && !isFuture && !available.has(isoKey)
            const isLink = isToday || (paid && !isFuture && !isUnavailable)

            return {
                dayText,
                isoKey,
                col,
                row,
                isToday,
                isFuture,
                isUnavailable,
                isLink,
            }
        })
    })
</script>

<div class="month" class:featured={fullMonth}>
    <h2 class="month-title">{label}</h2>
    <div class="weekdays">
        {#each ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as day}
            <span>{day}</span>
        {/each}
    </div>
    <ul class="days">
        {#if fullMonth}
            {#each { length: firstDayOffset } as _, index (index)}
                <li aria-hidden="true"><span class="empty"></span></li>
            {/each}
        {/if}
        {#each days as day (day.isoKey)}
            {@const outcome = day.isFuture ? undefined : outcomes[day.isoKey]}
            {@const ariaLabel = day.isFuture
                ? `${day.isoKey}, upcoming`
                : outcome === "won"
                  ? `${day.isoKey}, beat Ava`
                  : outcome === "played"
                    ? `${day.isoKey}, played`
                    : outcome === "in-progress"
                      ? `${day.isoKey}, in progress`
                      : day.isToday
                        ? `${day.isoKey}, today`
                        : day.isoKey}
            <li
                style:grid-column-start={fullMonth ? undefined : day.col}
                style:grid-row-start={fullMonth ? undefined : day.row}
            >
                <svelte:element
                    this={day.isLink ? "a" : "span"}
                    href={day.isLink
                        ? day.isToday
                            ? "/play"
                            : `/archive/${day.isoKey}`
                        : undefined}
                    aria-label={ariaLabel}
                    title={ariaLabel}
                    class:won={outcome === "won"}
                    class:today={day.isToday}
                    class:future={day.isFuture || day.isUnavailable}
                >
                    {#if outcome === "played"}
                        <span class="mark" aria-hidden="true">
                            {@render tick()}
                        </span>
                    {:else if outcome === "in-progress"}
                        <span class="mark" aria-hidden="true">
                            {@render logo()}
                        </span>
                    {:else}
                        {day.dayText}
                    {/if}
                </svelte:element>
            </li>
        {/each}
        {#if fullMonth}
            {#each { length: trailingEmpty } as _, index (index)}
                <li aria-hidden="true"><span class="empty"></span></li>
            {/each}
        {/if}
    </ul>
</div>

<style>
    .month {
        inline-size: 100%;
    }

    .month-title {
        font-weight: bold;
        padding-block-end: var(--space-1);
        margin-block-end: var(--space-2);
        border-block-end: var(--border-width) solid var(--color-border);
    }

    .weekdays,
    .days {
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        gap: 2px;
    }

    .weekdays {
        font-weight: bold;
        text-align: center;
        margin-block-end: var(--space-1);
    }

    .days :is(a, span) {
        display: grid;
        place-items: center;
        aspect-ratio: 1;
        background-color: var(--color-surface);
        font-variant-numeric: tabular-nums;
    }

    .month.featured .days {
        gap: var(--border-width);
        border: var(--border-width) solid var(--color-border);
        background-color: var(--color-border);

        & .today:not(.won) {
            border: 0;
            box-shadow: inset 0 0 0 2px var(--color-foreground);
        }
    }

    @media (min-width: 36rem) {
        .month.featured .days :is(a, span) {
            aspect-ratio: 4 / 3;
        }
    }

    .days .future {
        color: var(--color-muted);
    }

    .days .today:not(.won) {
        border: var(--border-width) solid var(--color-border);
        font-weight: bold;
    }

    .days .won {
        background-color: var(--color-foreground);
        color: var(--color-surface);
        font-weight: bold;
    }

    .days a {
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out),
            box-shadow var(--duration-fast) var(--ease-out);

        &:hover,
        &:focus-visible {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }

        &.won:hover,
        &.won:focus-visible {
            background-color: var(--color-surface);
            color: var(--color-foreground);
            box-shadow: inset 0 0 0 var(--border-width) var(--color-foreground);
        }
    }

    .mark {
        display: inline-block;
        inline-size: var(--space-4);
        block-size: var(--space-4);
    }
</style>
