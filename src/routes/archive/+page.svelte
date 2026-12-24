<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import JoinPatreon from "@/JoinPatreon.svelte"
    import MonthCalendar, { type DateOutcome } from "@/MonthCalendar.svelte"
    import type { PatronTier } from "$lib/server/session"
    import type { HistorySummary } from "$lib/server/record"
    import { parseSavedGame } from "$lib/session/gameState"
    import { page } from "$app/state"
    import { hydrateAccount, logoutAccount } from "$lib/account"
    import { onMount } from "svelte"

    const LOCAL_GAME_KEY = /^boggle_(\d{4}-\d{2}-\d{2})$/

    const {
        data,
    }: {
        data: {
            tier: PatronTier | null
            fullName: string | null
            today: string
            dates: string[]
            pastMonthCount: number
            history: HistorySummary | null
            error: string | null
        }
    } = $props()

    const kickback = $derived(page.url.searchParams.get("kickback") !== null)
    const currentYear = $derived(Number(data.today.slice(0, 4)))
    const currentMonth = $derived(Number(data.today.slice(5, 7)))

    let localOutcomes = $state<Record<string, DateOutcome>>({})
    let pastOpen = $state(false)
    let pastDates = $state<string[] | null>(null)
    let loadingPast = $state(false)
    let pastError = $state(false)

    const outcomes = $derived.by(() => ({
        ...localOutcomes,
        ...(data.history?.outcomes ?? {}),
    }))

    const pastMonths = $derived.by(() => {
        if (!pastDates) return []
        const groups = new Map<
            string,
            { year: number; month: number; dates: string[] }
        >()
        for (const date of pastDates) {
            const key = date.slice(0, 7)
            let group = groups.get(key)
            if (!group) {
                group = {
                    year: Number(date.slice(0, 4)),
                    month: Number(date.slice(5, 7)),
                    dates: [],
                }
                groups.set(key, group)
            }
            group.dates.push(date)
        }
        return [...groups.values()]
    })

    const readLocalGames = () => {
        const next: Record<string, DateOutcome> = {}
        for (let index = 0; index < localStorage.length; index++) {
            const key = localStorage.key(index)
            if (!key) continue
            const match = LOCAL_GAME_KEY.exec(key)
            if (!match) continue
            const saved = parseSavedGame(localStorage.getItem(key))
            if (!saved) continue
            next[match[1]] = saved.gameOver ? "played" : "in-progress"
        }
        localOutcomes = next
    }

    const loadPastMonths = async () => {
        if (pastDates !== null || loadingPast) return
        loadingPast = true
        pastError = false
        try {
            const res = await fetch("/archive/past")
            if (!res.ok) throw new Error()
            const body: { dates: string[] } = await res.json()
            pastDates = body.dates
        } catch {
            pastError = true
        } finally {
            loadingPast = false
        }
    }

    const handlePastToggle = (event: Event) => {
        const details = event.currentTarget as HTMLDetailsElement
        pastOpen = details.open
        if (details.open) loadPastMonths()
    }

    onMount(async () => {
        readLocalGames()
        if (data.tier !== null) await hydrateAccount(true)
    })
</script>

<Head title="Archive" description="Past puzzles from Beat Me at Boggle" />

<div class="page">
    <header class="page-header">
        <h1>Archive</h1>
        <a href="/" class="link">Return Home</a>
        <div class="page-header-end">
            {#if !data.tier}
                <a class="link" href="/account">Sign in</a>
            {:else}
                <button
                    type="button"
                    class="link"
                    onclick={async () => {
                        await logoutAccount()
                        window.location.href = "/"
                    }}
                >
                    Sign out
                </button>
            {/if}
        </div>
    </header>

    <main class="stack">
        {#if kickback}
            <div class="panel">
                <p>
                    You must subscribe to view past puzzles.
                    <JoinPatreon tier={data.tier} />
                </p>
            </div>
        {/if}

        {#if data.history && data.history.games > 0}
            <div class="panel">
                <dl class="record">
                    <div class="stat">
                        <dt>Beat Ava</dt>
                        <dd>{data.history.wins} / {data.history.games}</dd>
                    </div>
                    <div class="stat">
                        <dt>Average</dt>
                        <dd>{data.history.averageScore}</dd>
                    </div>
                    <div class="stat">
                        <dt>Best</dt>
                        <dd>{data.history.bestScore}</dd>
                    </div>
                    <div class="stat">
                        <dt>Streak</dt>
                        <dd>{data.history.currentStreak}</dd>
                    </div>
                    <div class="stat">
                        <dt>Best streak</dt>
                        <dd>{data.history.longestStreak}</dd>
                    </div>
                </dl>
            </div>
        {/if}

        <div class="panel">
            <MonthCalendar
                year={currentYear}
                month={currentMonth}
                availableDates={data.dates}
                today={data.today}
                paid={data.tier === "paid"}
                {outcomes}
                fullMonth
            />
        </div>

        {#if !kickback && data.tier !== "paid"}
            <div class="panel">
                {#if data.tier === "free"}
                    <p>
                        Past puzzles are available to Patreon supporters.
                        <JoinPatreon tier={data.tier} />
                    </p>
                {:else}
                    <p>
                        <a class="link" href="/account">Sign in</a> to track your
                        record, or <JoinPatreon tier={data.tier} /> to play past
                        puzzles.
                    </p>
                {/if}
            </div>
        {/if}

        {#if data.pastMonthCount > 0}
            <details class="panel past-months" ontoggle={handlePastToggle}>
                <summary
                    onpointerenter={loadPastMonths}
                    onfocus={loadPastMonths}
                >
                    Past months
                </summary>
                {#if pastOpen}
                    <div class="past-content">
                        {#if loadingPast}
                            <p>Loading...</p>
                        {:else if pastError}
                            <p>
                                Could not load past months.
                                <button
                                    type="button"
                                    class="link"
                                    onclick={loadPastMonths}
                                >
                                    Try again
                                </button>
                            </p>
                        {:else}
                            <div class="past-grid">
                                {#each pastMonths as group (`${group.year}-${group.month}`)}
                                    <MonthCalendar
                                        year={group.year}
                                        month={group.month}
                                        availableDates={group.dates}
                                        today={data.today}
                                        paid={data.tier === "paid"}
                                        {outcomes}
                                    />
                                {/each}
                            </div>
                        {/if}
                    </div>
                {/if}
            </details>
        {/if}
    </main>
</div>

<style>
    .record {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: var(--space-3) var(--space-5);
        font-variant-numeric: tabular-nums;
    }

    .stat {
        display: flex;
        flex-direction: column-reverse;

        & dt {
            font-weight: normal;
        }

        & dd {
            font-weight: bold;
        }
    }

    .past-months {
        padding: 0;

        & summary {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: var(--space-3) var(--space-4);
            border-block-end: var(--border-width) solid transparent;
            cursor: pointer;
            font-weight: bold;
            list-style: none;
            transition:
                background-color var(--duration-fast) var(--ease-out),
                color var(--duration-fast) var(--ease-out);

            &::-webkit-details-marker {
                display: none;
            }

            &::after {
                content: "+";
            }

            &:hover,
            &:focus-visible {
                background-color: var(--color-foreground);
                color: var(--color-surface);
            }
        }

        &[open] summary {
            border-block-end-color: var(--color-border);

            &::after {
                content: "−";
            }
        }
    }

    .past-content {
        padding: var(--space-4);
    }

    .past-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-6) var(--space-5);
    }

    @media (min-width: 36rem) {
        .past-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }
</style>
