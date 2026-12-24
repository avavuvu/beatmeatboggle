<script lang="ts">
    import type { DayStats, WordStat } from "$lib/stats/types"
    import { loadGameState, type SavedGameState } from "$lib/session/gameState"
    import { restoreSavedPlay } from "$lib/game/restorePlay"
    import { loadDirtyWords } from "$lib/dictionary/load"
    import { scorePlayer } from "$lib/game/scoring"
    import preferences from "$lib/Preferences.svelte"
    import {
        formatPercentage,
        getAverageFoundWordLength,
        getBestWord,
        getFoundPercentage,
        getFoundTogetherPercentage,
        getLongestWord,
        getMostCommonMissedWords,
        getRarestWords,
    } from "$lib/stats/calculations"
    import StatsSummary from "@/stats/StatsSummary.svelte"
    import StatsWordTable from "@/stats/StatsWordTable.svelte"
    import WordDialog from "@/stats/WordDialog.svelte"

    const LIST_LIMIT = 5

    const { data }: { data: DayStats } = $props()

    let playerScore = $state<number | null>(null)
    let foundWords = $state<string[] | null>(null)
    let playerHardMode = $state(false)
    let inspectedWord = $state<WordStat | null>(null)

    const playerWordSet = $derived(foundWords ? new Set(foundWords) : null)
    const avaWordSet = $derived(
        data.scores.avasWords ? new Set(data.scores.avasWords) : null
    )
    const wordMap = $derived(
        new Map(data.words.map((entry) => [entry.word, entry]))
    )

    const playerWordCount = $derived(foundWords?.length ?? null)

    const seedWordStat = $derived(
        data.seedWord ? (wordMap.get(data.seedWord.toLowerCase()) ?? wordMap.get(data.seedWord) ?? null) : null
    )
    const longestWord = $derived(getLongestWord(data.words))
    const bestWord = $derived(getBestWord(data.words))
    const averageWordLength = $derived(getAverageFoundWordLength(data.words))
    const foundTogetherPercentage = $derived(
        getFoundTogetherPercentage(data.words)
    )

    const freakWords = $derived(
        data.words.filter(({ plays }) => plays === 0)
    )

    const playerFoundPercentage = $derived(
        foundWords ? getFoundPercentage(data.words, foundWords) : null
    )

    const playerRarestWord = $derived(
        foundWords
            ? (getRarestWords(data.words, foundWords, 1)[0] ?? null)
            : null
    )

    const playerMissedWords = $derived(
        foundWords
            ? getMostCommonMissedWords(data.words, foundWords, LIST_LIMIT)
            : []
    )

    const avaRareWords = $derived(
        data.scores.avasWords
            ? getRarestWords(data.words, data.scores.avasWords, LIST_LIMIT)
            : []
    )

    const avaMissedWords = $derived(
        data.scores.avasWords
            ? getMostCommonMissedWords(
                  data.words,
                  data.scores.avasWords,
                  LIST_LIMIT
              )
            : []
    )

    $effect(() => {
        const { dateKey } = data
        const { avasWords } = data.scores

        playerScore = null
        foundWords = null
        playerHardMode = false

        let cancelled = false

        const show = (saved: SavedGameState | null) => {
            if (cancelled || !saved?.gameOver || saved.foundWords.length === 0) return

            foundWords = saved.foundWords
            playerHardMode = saved.hardMode === true

            loadDirtyWords().then(() => {
                if (cancelled) return

                playerScore = scorePlayer({
                    words: saved.foundWords,
                    match: {
                        opponentWords: avasWords,
                        fairFight:
                            saved.hardMode === true ||
                            preferences.settings.fairFight.value,
                        seedWord: data.seedWord,
                        boardDate: data.dateKey,
                    },
                })
            })
        }

        const saved = loadGameState(dateKey)
        if (saved) show(saved)
        else restoreSavedPlay(dateKey).then(show)

        return () => {
            cancelled = true
        }
    })
</script>

{#snippet proseWord(entry: WordStat)}
    <button
        type="button"
        class="word-trigger"
        class:selected={inspectedWord?.word === entry.word}
        onclick={() => (inspectedWord = entry)}
    >
        {entry.word.toUpperCase()}
    </button>
{/snippet}

{#snippet wordList(entries: WordStat[], showPercentage = true)}
    <ul class="word-list cluster">
        {#each entries as entry (entry.word)}
            <li class="word-entry">
                <button
                    type="button"
                    class="word-trigger"
                    class:selected={inspectedWord?.word === entry.word}
                    onclick={() => (inspectedWord = entry)}
                >
                    {entry.word.toLowerCase()}
                </button>
                {#if showPercentage}
                    <span>({formatPercentage(entry.percentage)})</span>
                {/if}
            </li>
        {/each}
    </ul>
{/snippet}

<div class="stats stack">
    <section class="panel stack">
        {#if data.previousHref || data.nextHref}
            <nav class="day-nav" aria-label="Other days">
                {#if data.previousHref}
                    <a href={data.previousHref} class="link">← Previous</a>
                {/if}
                {#if data.nextHref}
                    <a href={data.nextHref} class="link next">Next →</a>
                {/if}
            </nav>
        {/if}

        <StatsSummary {data} {playerScore} {playerWordCount} {playerHardMode} />
    </section>

    <section class="panel stack">
        {#if seedWordStat}
            <p>
                <strong class="lead">
                    The hidden word was {@render proseWord(seedWordStat)}
                </strong>
                {seedWordStat.plays}
                {seedWordStat.plays === 1 ? "player" : "players"} found it.
            </p>
        {/if}

        {#if longestWord && longestWord.word !== seedWordStat?.word}
            <p>
                <strong class="lead">
                    The longest possible word was {@render proseWord(longestWord)}
                </strong>
                Which was only found by {longestWord.plays} players.
            </p>
        {/if}

        {#if averageWordLength !== null}
            <p>
                The average word found was
                <strong>{averageWordLength.toFixed(1)}</strong> letters long.
            </p>
        {/if}

        {#if bestWord}
            <p>
                <strong class="lead">
                    The best word was {@render proseWord(bestWord)}
                </strong>
                It earned players the most points in total.
                {formatPercentage(bestWord.percentage)} of players found it.
            </p>
        {/if}

        <p>
            Together, players found
            <strong>{formatPercentage(foundTogetherPercentage)}</strong> of all
            possible words.
        </p>

        {#if freakWords.length > 0}
            <div class="subsection stack">
                <h2>Freak words</h2>
                <p>These freaky words were not played by anyone:</p>
                {@render wordList(freakWords, false)}
            </div>
        {/if}
    </section>

    {#if foundWords || data.scores.avasWords}
        <div class="panel stack">
            {#if foundWords}
                <section class="stack">
                    {#if playerFoundPercentage !== null}
                        <p>
                            <strong>
                                You found {formatPercentage(playerFoundPercentage)} of
                                all possible words.
                            </strong>
                        </p>
                    {/if}

                    {#if playerRarestWord}
                        <p>
                            <strong class="lead">
                                Your rarest word was {@render proseWord(playerRarestWord)}.
                            </strong>
                            Only {formatPercentage(playerRarestWord.percentage)} of
                            players found it.
                        </p>
                    {/if}

                    {#if playerMissedWords.length > 0}
                        <div class="subsection stack">
                            <h2>Common words you missed:</h2>
                            {@render wordList(playerMissedWords)}
                        </div>
                    {/if}
                </section>
            {/if}

            {#if foundWords && data.scores.avasWords}
                <hr />
            {/if}

            {#if data.scores.avasWords}
                <section class="stack">
                    {#if avaRareWords.length > 0}
                        <div class="subsection stack">
                            <h2>Ava's rarest words:</h2>
                            {@render wordList(avaRareWords)}
                        </div>
                    {/if}

                    {#if avaMissedWords.length > 0}
                        <div class="subsection stack">
                            <h2>Common words Ava missed:</h2>
                            {@render wordList(avaMissedWords)}
                        </div>
                    {/if}
                </section>
            {/if}
        </div>
    {/if}

    <section class="panel">
        <StatsWordTable
            words={data.words}
            playerWords={playerWordSet}
            avaWords={avaWordSet}
            selectedWord={inspectedWord?.word ?? null}
            onselect={(word) => (inspectedWord = word)}
        />
    </section>
</div>

<WordDialog
    word={inspectedWord?.word ?? null}
    onclose={() => (inspectedWord = null)}
/>

<style>
    .stats {
        --stack-space: var(--space-4);
    }

    .day-nav {
        display: flex;
        justify-content: space-between;
        gap: var(--space-4);
    }

    .next {
        margin-inline-start: auto;
    }

    .lead {
        display: block;
    }

    .subsection {
        --stack-space: var(--space-2);
    }

    .word-list {
        --cluster-space: var(--space-1) var(--space-4);
    }

    .word-entry {
        display: inline-flex;
        align-items: baseline;
        gap: 1ch;
    }

    .word-trigger {
        font-weight: inherit;
        transition:
            background-color var(--duration) var(--ease-out),
            color var(--duration) var(--ease-out);

        &.selected {
            text-decoration: underline;
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }
</style>
