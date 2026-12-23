<script lang="ts">
    import { domToPng } from "modern-screenshot"
    import { round } from "$lib/wrapped/days"
    import { LOGO_LETTERS, LOGO_VIEWBOX } from "$lib/wrapped/logo"
    import type { Wrapped } from "$lib/wrapped/types"

    const {
        player,
        profileLabel,
    }: {
        player: Wrapped
        profileLabel: string | null
    } = $props()

    let card: HTMLDivElement | undefined = $state()
    let copied = $state(false)
    let downloading = $state(false)

    const wins = $derived(player.versusAva?.wins ?? 0)
    const matchups = $derived(
        player.versusAva
            ? player.versusAva.wins + player.versusAva.losses + player.versusAva.ties
            : player.games
    )
    const winRate = $derived(matchups > 0 ? Math.round((wins / matchups) * 100) : 0)

    const stats = $derived.by(() => {
        const list: Array<[string, string]> = []
        if (player.longestWord) {
            list.push(["Longest word", player.longestWord.word.toUpperCase()])
        }
        if (player.rarestFind) {
            list.push(["Rarest word", player.rarestFind.word.toUpperCase()])
        }
        list.push(["Best game", `Top ${Math.max(0.1, round(100 - player.bestGame.percentile))}%`])
        if (profileLabel) {
            list.push(["Profile", profileLabel])
        }
        return list
    })

    const copyResults = async () => {
        const lines = [
            `Beat Me at Boggle — Wrapped ${player.year}`,
            `I beat Ava at Boggle ${wins} ${wins === 1 ? "time" : "times"}, of ${player.games} ${player.games === 1 ? "game" : "games"} played (${winRate}%)`,
            "",
            ...stats.map(([label, value]) => `${label}: ${value}`),
            "",
            "beatmeatboggle.com/wrapped",
        ]
        try {
            await navigator.clipboard.writeText(lines.join("\n"))
            copied = true
            setTimeout(() => {
                copied = false
            }, 2000)
        } catch {}
    }

    const downloadImage = async () => {
        if (!card || downloading) return
        downloading = true
        try {
            await document.fonts.ready
            const surface =
                getComputedStyle(document.body).getPropertyValue("--color-surface").trim() ||
                "#faf3ea"
            const dataUrl = await domToPng(card, {
                scale: 2,
                backgroundColor: surface,
            })
            const link = document.createElement("a")
            link.href = dataUrl
            link.download = `boggle-wrapped-${player.year}.png`
            link.click()
        } finally {
            downloading = false
        }
    }
</script>

<div class="summary">
    <div bind:this={card} class="card panel stack">
        <div class="card-header">
            <svg
                viewBox="{LOGO_VIEWBOX.x} {LOGO_VIEWBOX.y} {LOGO_VIEWBOX.width} {LOGO_VIEWBOX.height}"
                aria-hidden="true"
            >
                {#each LOGO_LETTERS as { fill }}
                    <path d={fill} />
                {/each}
            </svg>
            <span class="year">Wrapped {player.year}</span>
        </div>

        <div class="wins stack">
            <div class="wins-title">I beat Ava at Boggle</div>
            <div class="wins-count">{wins}</div>
            <div>
                {wins === 1 ? "time" : "times"}, of {player.games}
                {player.games === 1 ? "game" : "games"} played ({winRate}%)
            </div>
        </div>

        <div class="stats">
            {#each stats as [label, value]}
                <div class="stat">
                    <span>{label}</span>
                    <strong>{value}</strong>
                </div>
            {/each}
        </div>

        <div class="site small">beatmeatboggle.com/wrapped</div>
    </div>

    <div class="actions cluster">
        <button
            type="button"
            class="link"
            onclick={downloadImage}
            disabled={downloading}
        >
            {downloading ? "Saving…" : "Download image"}
        </button>
        <button type="button" class="link" onclick={copyResults}>
            {copied ? "Copied!" : "Copy results"}
        </button>
    </div>
</div>

<style>
    .summary {
        position: relative;
        margin-block-start: 40vh;
    }

    .card {
        @media (width >= 40rem) {
            padding: var(--space-5);
        }
    }

    .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: var(--space-4);

        & svg {
            display: block;
            flex-shrink: 0;
            inline-size: 6rem;

            @media (width >= 40rem) {
                inline-size: 7rem;
            }
        }

        & path {
            fill: var(--color-foreground);
        }
    }

    .year {
        font-weight: bold;
        text-align: end;
    }

    .wins {
        --stack-space: var(--space-1);
        padding: var(--space-4);
        background-color: var(--color-foreground);
        color: var(--color-surface);
        text-align: center;

        @media (width >= 40rem) {
            padding: var(--space-5);
        }
    }

    .wins-title {
        font-weight: bold;
    }

    .wins-count {
        padding-block: var(--space-1);
        font-size: var(--text-3xl);
        font-weight: bold;
        line-height: 1;

        @media (width >= 40rem) {
            font-size: var(--text-4xl);
        }
    }

    .stats {
        border: var(--border-width) solid var(--color-border);
    }

    .stat {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: baseline;
        gap: var(--space-4);
        padding: var(--space-3);

        & + & {
            border-block-start: var(--border-width) solid var(--color-border);
        }

        & strong {
            overflow-wrap: break-word;
            text-align: end;
        }
    }

    .site {
        text-align: center;
    }

    .actions {
        --cluster-justify: center;
        --cluster-space: var(--space-5);
        border: var(--border-width) solid var(--color-border);
        border-block-start: 0;
        padding: var(--space-3);
        background-color: var(--color-surface);
    }
</style>
