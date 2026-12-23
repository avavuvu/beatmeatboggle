<script lang="ts">
    import { onDestroy, onMount } from "svelte"
    import { fade, slide } from "svelte/transition"
    import JSConfetti from "js-confetti"

    import { reveal } from "$lib/game/reveal"
    import { formatDateKey, isValidDateKey } from "$lib/dates"
    import { wipeDown } from "$lib/transitions"
    import type GameManager from "$lib/game/GameManager.svelte"
    import { challengeManager } from "$lib/challenge/challenge.svelte"
    import definitionManager from "$lib/DefinitionManager.svelte"
    import { fetchDayPlayStats, type DayPlayStats } from "$lib/stats/dayPlayStats"
    import { isRare, RARE_MISSED_SHARE, shareOf } from "$lib/stats/rarity"
    import { formatPercentage, getPercentile } from "$lib/stats/calculations"
    import { getStoredAccount } from "$lib/account"
    import { getPatreonPrice } from "$lib/patreonPrice"
    import { logo } from "./icons/logo.svelte"
    import WordList from "./WordList.svelte"
    import WordButton from "./WordButton.svelte"
    import MessageBubble from "./ui/MessageBubble.svelte"

    let {
        game,
        selectedWord = $bindable(null),
    }: {
        game: GameManager
        selectedWord?: string | null
    } = $props()

    // svelte-ignore state_referenced_locally
    const { session, foundWords, isHardMode } = game

    const {
        opponentName,
        scores,
        didWin,
        opponentWords,
        playerWords,
        missedWords,
        foundByYou,
        uniqueToYou,
    } = reveal({ session, foundWords, isHardMode })

    const isPractice = session.playerState === "practice"
    const seedWord = session.seedWord

    const delay = 1000
    const wordsDelay = isPractice ? delay + 800 : delay + 1300
    const footerDelay = wordsDelay + 450

    const topScore = $derived(
        Math.max(scores.you, scores.opponent, game.averageGameScore ?? 0, 1)
    )

    const delayStyle = (index: number) =>
        `animation-delay: ${delay + index * 400}ms;`

    let dayStats = $state<DayPlayStats | null>(null)
    let copied = $state(false)
    let isPaid = $state(false)
    let copyTimer: ReturnType<typeof setTimeout> | undefined

    const patreonPrice = $derived(getPatreonPrice(game.country))

    const shares = $derived(dayStats?.shares ?? null)

    const percentile = $derived.by(() => {
        const distribution = dayStats?.distribution
        if (!distribution) return null
        const players = distribution.reduce(
            (total, { count }) => total + count,
            0
        )
        return getPercentile(distribution, players, scores.you)
    })

    const rare = (word: string) => isRare({ word, shares })
    const rareMissed = (word: string) =>
        isRare({ word, shares, threshold: RARE_MISSED_SHARE })
    const selectedShare = $derived(
        selectedWord ? shareOf({ word: selectedWord, shares }) : null
    )

    const resultText = $derived(
        isPractice
            ? "Nice game!"
            : didWin
              ? `I beat ${opponentName} at Boggle!`
              : `I couldn't quite beat ${opponentName} at Boggle :(`
    )

    const shareText = $derived.by(() => {
        const heading = isPractice
            ? "🌀 Beat Me at Boggle, Practice"
            : isValidDateKey(session.dateKey)
              ? `🌀 Beat Me at Boggle, ${formatDateKey(session.dateKey)}`
              : "🌀 Beat Me at Boggle"

        if (isPractice) {
            return [
                heading,
                `Score: ${scores.you} (${playerWords.length} words)`,
                "",
                "beatmeatboggle.com",
            ].join("\n")
        }

        const labelWidth = Math.max("Me:".length, `${opponentName}:`.length) + 1
        const meLabel = "Me:".padEnd(labelWidth)
        const opponentLabel = `${opponentName}:`.padEnd(labelWidth)

        return [
            heading,
            resultText,
            `${meLabel}${scores.you} (${playerWords.length} words)`,
            `${opponentLabel}${scores.opponent} (${opponentWords.length} words)`,
            "",
            "beatmeatboggle.com",
        ].join("\n")
    })

    const copyScore = async () => {
        try {
            await navigator.clipboard.writeText(shareText)
            copied = true
            clearTimeout(copyTimer)
            copyTimer = setTimeout(() => {
                copied = false
            }, 2000)
        } catch {}
    }

    const onWordClick = (word: string) => {
        challengeManager.showChallenge = false

        if (selectedWord === word) {
            definitionManager.setWord(word)
            return
        }

        definitionManager.clearWord()
        selectedWord = word
    }

    const openChallenge = () => {
        definitionManager.clearWord()
        challengeManager.showChallenge = true
    }

    onMount(() => {
        isPaid = getStoredAccount()?.tier === "paid"
        if (isPractice) return

        fetchDayPlayStats(session.dateKey).then((stats) => {
            dayStats = stats
        })
    })

    onMount(() => {
        if (!didWin) return

        const confetti = new JSConfetti()
        confetti.addConfetti({ confettiRadius: 6 })

        return () => confetti.destroyCanvas()
    })

    onDestroy(() => clearTimeout(copyTimer))
</script>

{#snippet chartBar(index: number, score: number, name: string)}
    {@const ratio = score / topScore}
    <div class="chart-bar">
        <div
            class="bar-label appear"
            class:move={ratio < 0.35}
            style={delayStyle(index)}
        >
            <p class="bar-name">{name}</p>
            <p>{Math.floor(score)}</p>
        </div>
        <div
            class="bar rise"
            class:player={index === 0}
            style="height: {ratio * 100}%; {delayStyle(index)}"
        ></div>
    </div>
{/snippet}

<div transition:slide={{ delay }} class="reveal">
    <div class="chart">
        <div class="bars">
            {@render chartBar(0, scores.you, "You!")}
            {#if isPractice}
                <a
                    href="/practice"
                    class="play-again link appear"
                    style={delayStyle(1)}
                >
                    Play Again
                </a>
            {:else}
                {@render chartBar(1, scores.opponent, opponentName)}
                {#if game.averageGameScore !== undefined}
                    {@render chartBar(2, game.averageGameScore, "Average")}
                {:else}
                    <div
                        class="average-loading"
                        role="status"
                        aria-label="Loading the average score"
                    >
                        <div class="average-spinner appear" style={delayStyle(2)}>
                            {@render logo()}
                        </div>
                    </div>
                {/if}
            {/if}
        </div>
        {#if selectedWord && selectedShare !== null}
            <div in:wipeDown out:fade={{ duration: 150 }} class="word-share">
                <button class="close link" onclick={() => (selectedWord = null)}>
                    Close
                </button>
                <div class="share">
                    <span class="share-word">{selectedWord.toUpperCase()}</span>
                    <span>
                        found by {formatPercentage(selectedShare * 100)} of players
                    </span>
                </div>
            </div>
        {/if}
    </div>
    <div class="words appear" style="animation-delay: {wordsDelay}ms;">
        {#if !isPractice}
            <h2>{opponentName}'s words</h2>
            <p class="prompt">
                Tap a word to see its definition
            </p>
            <WordList
                words={opponentWords}
                {selectedWord}
                {onWordClick}
                marks={(word) => ({
                    found: foundByYou.has(word),
                    rare: false,
                })}
            />

            <hr />
        {/if}

        <h2>Your words</h2>
        <WordList
            words={playerWords}
            {selectedWord}
            {onWordClick}
            marks={(word) => ({
                unique: uniqueToYou.has(word),
                rare: rare(word),
            })}
        />
        <div class="summary flow">
            {#if seedWord}
                <p>
                    {#if foundByYou.has(seedWord)}
                        You found the <a href="/about/boards" class="link">hidden word</a>! Which today was
                    {:else}
                        The <a href="/about/boards" class="link">hidden word</a> today was
                    {/if}
                    <strong
                        ><WordButton
                            word={seedWord}
                            selected={selectedWord === seedWord}
                            onclick={() => onWordClick(seedWord)}
                            inverted
                            uppercase
                        /></strong
                    >.
                </p>
            {/if}

            {#if percentile !== null}
                <p>
                    You did better than {formatPercentage(percentile)} of players
                </p>
            {/if}
            <p>
                {#if session.isArchive}
                    <a href="/stats/{session.dateKey}" class="link">Click here to see the full stats for this board</a>
                {:else}
                    <a href="/stats" class="link">Click here to see how you did on yesterday's board</a>
                {/if}
            </p>
        </div>

        <h2>Missed words</h2>
        <WordList
            words={missedWords}
            {selectedWord}
            {onWordClick}
            marks={(word) => ({ rare: rareMissed(word) })}
            rareLabel={false}
        />

        {#if !isPaid}
            <div class="support flow">
                <p>
                    I don't run ads on Beat Me at Boggle. Consider subscribing
                    for {patreonPrice} a month for access to past puzzles!
                </p>
                <p>
                    <a
                        href="https://www.patreon.com/2722716/join"
                        class="link"
                        target="_blank"
                        rel="noopener noreferrer"
                    >Patreon →</a>
                </p>
            </div>
        {/if}
    </div>
    <div class="footer appear" style="animation-delay: {footerDelay}ms;">
        <div class="bubble-row">
            <MessageBubble>{resultText}</MessageBubble>
        </div>
        <div class="actions" class:single={isPractice}>
            <button
                type="button"
                class="action primary"
                onclick={copyScore}
            >
                {copied ? "Copied!" : "Click to share"}
            </button>
            {#if !isPractice}
                <button
                    type="button"
                    class="action"
                    onclick={openChallenge}
                >
                    Challenge someone
                </button>
            {/if}
        </div>
    </div>
</div>

<style>
    .reveal {
        display: grid;
        grid-template-rows: minmax(0, 1fr) minmax(0, 2fr) auto;
        block-size: 100%;
        background-color: var(--color-surface);
    }

    .chart {
        display: grid;
        grid-template-rows: minmax(0, 1fr);
        min-block-size: 0;
        padding: var(--space-2);

        & > * {
            grid-area: 1 / 1;
        }
    }

    .bars {
        display: flex;
        gap: var(--space-1);
        min-block-size: 0;
    }

    .chart-bar {
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        inline-size: 100%;
        min-inline-size: 0;
        text-align: center;
    }

    .bar-label {
        position: absolute;
        inline-size: 100%;
        color: var(--color-surface);
        text-align: center;
    }

    .bar-name {
        overflow: hidden;
        padding-inline: var(--space-1);
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .play-again,
    .average-loading {
        display: flex;
        justify-content: center;
        align-items: center;
        inline-size: 100%;
        text-align: center;
    }

    .average-spinner {
        inline-size: var(--space-6);
        block-size: var(--space-6);
        animation: spin 2s linear infinite;
    }

    .word-share {
        z-index: var(--z-raised);
        display: grid;
        grid-template-rows: auto 1fr;
        background-color: var(--color-surface);
    }

    .close {
        justify-self: end;
        padding-inline: var(--space-1);
    }

    .share {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        text-align: center;
    }

    .share-word {
        font-size: var(--text-lg);
        font-weight: bold;
    }

    .words {
        overflow-y: auto;
        padding: var(--space-2);

        & hr {
            margin-block: var(--space-4);
        }
    }

    .prompt {
        font-style: italic;
        margin-block-end: var(--space-2);
    }

    .summary {
        --flow-space: var(--space-2);
        margin: var(--space-4) calc(-1 * var(--space-2));
        padding: var(--space-2);
        background-color: var(--color-foreground);
        color: var(--color-surface);
    }

    .support {
        --flow-space: var(--space-2);
        margin: var(--space-4) calc(-1 * var(--space-2)) calc(-1 * var(--space-2));
        padding: var(--space-2);
        background-color: var(--color-foreground);
        color: var(--color-surface);
    }

    .footer {
        display: flex;
        flex-direction: column;
    }

    .bubble-row {
        display: flex;
        justify-content: flex-end;
        padding: var(--space-2);
    }

    .actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        border-block-start: var(--border-width) solid var(--color-border);

        &.single {
            grid-template-columns: 1fr;
        }
    }

    .action {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--space-2) var(--space-1);
        background-color: var(--color-surface);
        color: var(--color-foreground);
        font-size: var(--text-sm);
        white-space: nowrap;
        text-align: center;
        transition:
            background-color var(--duration-fast) var(--ease-out),
            color var(--duration-fast) var(--ease-out);

        &:hover,
        &:focus-visible {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }

        &.primary {
            background-color: var(--color-foreground);
            color: var(--color-surface);

            &:hover,
            &:focus-visible {
                background-color: var(--color-surface);
                color: var(--color-foreground);
            }
        }

        & + & {
            border-inline-start: var(--border-width) solid var(--color-border);
        }
    }

    .move {
        position: unset;
        color: var(--color-foreground);
    }

    .bar {
        background-color: var(--color-foreground);

        &.player {
            background-color: var(--color-muted);
        }
    }

    .appear {
        animation: appear var(--duration-slow) var(--ease-out) both;
    }

    .rise {
        animation: rise var(--duration-slow) var(--ease-out) both;
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @keyframes rise {
        from {
            height: 0;
        }
    }
</style>
