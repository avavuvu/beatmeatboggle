<script lang="ts">
    import type { ResolvedBoard } from "$lib/board/settings"

    let date = $state(new Date().toISOString().slice(0, 10))

    let board: ResolvedBoard | null = $state(null)
    let error: string | null = $state(null)
    let busy = $state(false)

    const reroll = async () => {
        busy = true
        error = null

        const response = await fetch("/api/board/reroll", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                authorization: localStorage.getItem("admin_token") ?? "",
            },
            body: JSON.stringify({ dateKey: date }),
        })

        const body = await response.json()

        if (response.ok) {
            board = body
        } else {
            error = body.error ?? `request failed: ${response.status}`
        }

        busy = false
    }
</script>

<div class="center-screen">
    <main class="panel">
    <div class="stack">
        <input
            type="date"
            bind:value={date}
            oninput={() => {
                board = null
                error = null
            }}
        />

        <ul>
            <li>
                <a class="link" href="/early/admin/play?date={date}">play</a>
            </li>
            <li>
                <button
                    type="button"
                    class="link"
                    onclick={reroll}
                    disabled={busy}
                >
                    {busy ? "rerolling..." : "reroll"}
                </button>
            </li>
        </ul>

        {#if error}
            <p class="error">{error}</p>
        {/if}

        {#if board}
            <div class="stack board">
                <div
                    class="letters"
                    style:grid-template-columns="repeat({board.size}, 1fr)"
                >
                    {#each board.letters as letter}
                        <span>{letter}</span>
                    {/each}
                </div>
                <p>{board.totalWords.length} words</p>
            </div>
        {/if}
    </div>
</main>
</div>

<style>
    .center-screen {
        display: flex;
        justify-content: center;
        align-items: center;
        min-block-size: 100dvh;
        padding: var(--space-6) var(--space-4);
    }

    main {
        inline-size: min(100%, var(--measure-narrow));
        padding: var(--space-6);
        text-align: center;
    }

    input {
        align-self: center;
        padding: var(--space-2);
        background-color: var(--color-foreground);
        color: var(--color-surface);
        text-align: center;
    }

    ul {
        text-align: start;
    }

    .board {
        --stack-space: var(--space-2);
    }

    .letters {
        display: grid;
        gap: var(--space-1);
        inline-size: 12rem;
        margin-inline: auto;
        font-weight: bold;
        text-transform: uppercase;

        & span {
            display: flex;
            justify-content: center;
            align-items: center;
            aspect-ratio: 1;
            border: var(--border-width) solid var(--color-border);
        }
    }
</style>
