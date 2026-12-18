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

<div class="relative mt-[40vh]">
    <div bind:this={card} class="border bg-surface text-foreground p-4 sm:p-6 flex flex-col gap-4">
        <div class="flex items-center justify-between gap-4">
            <svg
                class="w-24 sm:w-28 block shrink-0"
                viewBox="{LOGO_VIEWBOX.x} {LOGO_VIEWBOX.y} {LOGO_VIEWBOX.width} {LOGO_VIEWBOX.height}"
                aria-hidden="true"
            >
                {#each LOGO_LETTERS as { fill }}
                    <path d={fill} class="fill-foreground" />
                {/each}
            </svg>
            <span class="font-bold text-right">Wrapped {player.year}</span>
        </div>

        <div class="bg-foreground text-surface p-4 sm:p-5 text-center flex flex-col gap-1">
            <div class="font-bold">I beat Ava at Boggle</div>
            <div class="text-5xl sm:text-6xl font-bold leading-none py-1">{wins}</div>
            <div>
                {wins === 1 ? "time" : "times"}, of {player.games}
                {player.games === 1 ? "game" : "games"} played ({winRate}%)
            </div>
        </div>

        <div class="border divide-y">
            {#each stats as [label, value]}
                <div class="p-3 flex justify-between items-baseline gap-4 flex-wrap">
                    <span>{label}</span>
                    <strong class="text-right break-words">{value}</strong>
                </div>
            {/each}
        </div>

        <div class="text-center text-sm">beatmeatboggle.com/wrapped</div>
    </div>

    <div class="border border-t-0 bg-surface p-3 flex justify-center gap-6 flex-wrap">
        <button
            type="button"
            class="underline cursor-pointer"
            onclick={downloadImage}
            disabled={downloading}
        >
            {downloading ? "Saving…" : "Download image"}
        </button>
        <button type="button" class="underline cursor-pointer" onclick={copyResults}>
            {copied ? "Copied!" : "Copy results"}
        </button>
    </div>
</div>
