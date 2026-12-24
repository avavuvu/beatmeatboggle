<script lang="ts">
    import type { DayStats } from "$lib/stats/types"
    import { dateFromKey } from "$lib/constants"
    import { formatDateKey } from "$lib/dates"
    import { WEEKDAYS, weekDayMap } from "$lib/board/settings"
    import {
        formatCountry,
        formatPercentage,
        getAverageScore,
        getBeatScorePercentage,
        getPercentile,
        getRank,
    } from "$lib/stats/calculations"
    import StatsBoard from "@/stats/StatsBoard.svelte"
    import StatsHistogram from "@/stats/StatsHistogram.svelte"

    const {
        data,
        playerScore,
        playerWordCount,
        playerHardMode = false,
    }: {
        data: DayStats
        playerScore: number | null
        playerWordCount: number | null
        playerHardMode?: boolean
    } = $props()

    const { distribution, players, avasScore, topPlayer, hardModeAverage } =
        $derived(data.scores)

    const dateFormatted = $derived(formatDateKey(data.dateKey))
    const weekday = $derived(WEEKDAYS[dateFromKey(data.dateKey).getUTCDay()])
    const dice = $derived(weekDayMap[weekday].dice)

    const isHardModeAverage = $derived(
        playerHardMode && hardModeAverage !== null
    )
    const overallAverageScore = $derived(
        getAverageScore(distribution, players)
    )
    const averageScore = $derived(
        isHardModeAverage ? hardModeAverage : overallAverageScore
    )

    const scoreDifference = $derived(
        playerScore !== null && avasScore !== null
            ? Math.abs(playerScore - avasScore)
            : null
    )

    const didWin = $derived(
        playerScore !== null && avasScore !== null && playerScore > avasScore
    )

    const beatAvaPercentage = $derived(
        avasScore !== null
            ? getBeatScorePercentage(distribution, players, avasScore)
            : null
    )

    const playerPercentile = $derived(
        playerScore !== null
            ? getPercentile(distribution, players, playerScore)
            : null
    )

    const playerRank = $derived(
        playerScore !== null ? getRank(distribution, playerScore) : null
    )
</script>

<section class="board-stage stack">
    <div class="board">
        <StatsBoard size={data.size} letters={data.letters} />
    </div>

    <p class="caption">
        {dateFormatted} was a <strong>{weekday}</strong> board; a
        <strong>{data.size}x{data.size}</strong>
        grid using
        <strong>
            {#if dice === "classic"}
                classic boggle dice generation
            {:else if dice === "word"}
                word-based generation
            {:else}
                other generation
            {/if}
        </strong>.
    </p>
</section>

<hr />

<section class="scores stack">
    {#if playerScore !== null}
        <div class="player-summary flow">
            <p>
                You found <strong>{playerWordCount}</strong> words, achieving a
                score of <strong>{playerScore}</strong>.
                {#if scoreDifference !== null}
                    {#if didWin}
                        You beat Ava by {scoreDifference} points.
                    {:else}
                        You didn't beat Ava by {scoreDifference} points.
                    {/if}
                {/if}
            </p>
            {#if playerPercentile !== null && playerRank !== null}
                <p>
                    You scored more than
                    <strong>{formatPercentage(playerPercentile)}</strong>
                    of players, and placed
                    <strong>#{playerRank}</strong>.
                </p>
            {/if}
        </div>
    {/if}

    <StatsHistogram {distribution} {avasScore} {playerScore} {averageScore} />

    <div class="flow">
        {#if averageScore !== null}
            <p>
                {#if isHardModeAverage}
                    The average score for <em>Hard Mode</em> players was
                    <strong>{Math.round(averageScore)} points</strong>.
                {:else}
                    The average score was
                <strong>{Math.round(averageScore)} points</strong>.
                {/if}
            </p>
        {/if}

        {#if topPlayer}
            <p>
                The best score was
                {#if topPlayer.country}
                    a player from
                    <strong>{formatCountry(topPlayer.country)}</strong>,
                {/if}
                with <strong>{topPlayer.score} points</strong>, finding
                <strong>{topPlayer.words} words</strong>.
                {#if overallAverageScore !== null}
                    It was
                    <strong>{Math.round(topPlayer.score - overallAverageScore)}</strong>
                    points better than the average.
                {/if}
            </p>
        {/if}

        {#if beatAvaPercentage !== null}
            <p>
                <strong>{formatPercentage(beatAvaPercentage)}</strong> of
                players beat Ava.
            </p>
        {/if}
    </div>
</section>

<style>
    .board-stage {
        --stack-space: var(--space-5);
        align-items: center;
        padding-block: var(--space-4);
    }

    .board {
        inline-size: min(100%, 22rem);
    }

    .caption {
        text-align: center;
    }

    .scores {
        --stack-space: var(--space-5);
    }

    .player-summary {
        --flow-space: var(--space-2);
        padding: var(--space-4);
        background-color: var(--color-foreground);
        color: var(--color-surface);
    }
</style>
