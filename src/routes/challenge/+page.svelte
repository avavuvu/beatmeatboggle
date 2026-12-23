<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import Game from "@/Game.svelte"
    import { page } from "$app/state"
    import { onMount } from "svelte"
    import { decodeChallenge } from "$lib/challenge/challengeToken"
    import type { ResolvedBoard } from "$lib/board/settings"
    import { loadGameState } from "$lib/session"
    import { restoreSavedPlay } from "$lib/game/restorePlay"
    import favicon from "$lib/assets/favicon.svg"

    type ChallengeSession = {
        dateKey: string
        board: ResolvedBoard
        opponentWords: string[] | null
        opponentName: string
        challengedBy: string
    }

    let challengeState: "loading" | "lander" | "playing" | "error" =
        $state("lander")

    let data: ChallengeSession | undefined = $state()

    let token = $state("")
    const challengeData = $derived(decodeChallenge(token))

    onMount(async () => {
        token = page.url.searchParams.get("token") || ""

        if (!token) {
            challengeState = "error"
            return
        }

        const decoded = decodeChallenge(token)
        if (decoded && loadGameState(decoded.date)?.gameOver) {
            challengeState = "loading"
        }

        const response = await fetch(
            `/api/challenge?token=${encodeURIComponent(token)}`
        )

        if (!response.ok) {
            challengeState = "error"
            return
        }

        const json = await response.json()

        data = {
            dateKey: json.date,
            board: json.board,
            opponentWords: json.opponentWords,
            opponentName: json.opponentName,
            challengedBy: json.challengedBy,
        }

        const existingChallenge = loadGameState(
            `${json.date}_challenge_${json.challengedBy}`
        )
        const existingDaily =
            loadGameState(json.date) ?? (await restoreSavedPlay(json.date))

        challengeState =
            existingChallenge?.gameOver || existingDaily?.gameOver
                ? "playing"
                : "lander"
    })
</script>

<Head title="You've been challenged!" />

{#if data && challengeState === "playing"}
    <Game
        dateKey={data.dateKey}
        board={data.board}
        playerStatus="player"
        opponentWords={data.opponentWords}
        opponentName={data.opponentName}
        challengedBy={data.challengedBy}
    />
{:else}
    <div class="lander stack">
        {#if !data && challengeState !== "error"}
            <img src={favicon} alt="" class="spinner" />
        {:else}
            <div class="spinner-space"></div>
        {/if}
        <a href="/" class="home">Beat Me at Boggle</a>
        <main class="panel stack">
            {#if challengeState === "loading"}
                <p>Loading challenge...</p>
            {:else if challengeState === "lander"}
                <p>
                    You've been challenged by <strong
                        >{challengeData?.name
                            ? `${challengeData.name}`
                            : ""}</strong
                    > to a game of Boggle...
                </p>

                <button
                    disabled={!data}
                    class="button primary"
                    onclick={() => (challengeState = "playing")}
                >
                    I accept the challenge
                </button>
            {:else if challengeState === "error"}
                <p>An error occurred while loading the challenge.</p>
                <a href="/" class="link">Return Home</a>
            {/if}
        </main>
    </div>
{/if}

<style>
    .lander {
        --stack-space: var(--space-2);
        justify-content: center;
        align-items: center;
        min-block-size: 100dvh;
        padding: var(--space-6) var(--space-4);
    }

    .spinner,
    .spinner-space {
        inline-size: var(--space-4);
        block-size: var(--space-4);
    }

    .home {
        font-weight: bold;
    }

    main {
        --stack-space: var(--space-5);
        align-items: center;
        padding: var(--space-6) var(--space-4);
        text-align: center;
    }
</style>
