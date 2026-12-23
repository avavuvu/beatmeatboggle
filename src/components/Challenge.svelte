<script lang="ts">
    import { page } from "$app/state"
    import { challengeManager } from "$lib/challenge/challenge.svelte"
    import { encodeChallenge } from "$lib/challenge/challengeToken"
    import type GameManager from "$lib/game/GameManager.svelte"
    import { onDestroy, onMount } from "svelte"
    import { getStoredAccount, saveAccountName } from "$lib/account"
    import Sheet from "./ui/Sheet.svelte"
    import MessageBubble from "./ui/MessageBubble.svelte"

    const { game }: { game: GameManager } = $props()

    const FEEDBACK_MS = 2000

    let name = $state("")
    let nameInput: HTMLInputElement | undefined = $state()
    let canShare = $state(false)
    let feedback = $state<string | null>(null)
    let feedbackTimer: ReturnType<typeof setTimeout> | undefined

    const shareLink = $derived(
        `${page.url.origin}/challenge?token=${encodeChallenge({
            date: game.session.dateKey,
            playerId: game.session.playerId || "",
            name: name.trim(),
        })}`
    )

    const hasName = $derived(name.trim().length > 0)

    const message = $derived(
        `${name.trim()} has challenged you to a game of Boggle!`
    )

    const buttonText = $derived.by(() => {
        if (feedback) return feedback
        if (!hasName) return "Add your name"
        return canShare ? "Send challenge" : "Copy link"
    })

    const focusName = () => nameInput?.focus()

    const showFeedback = (text: string) => {
        feedback = text
        clearTimeout(feedbackTimer)
        feedbackTimer = setTimeout(() => (feedback = null), FEEDBACK_MS)
    }

    const clearFeedback = () => {
        clearTimeout(feedbackTimer)
        feedback = null
    }

    onMount(() => {
        canShare = typeof navigator.share === "function"

        const savedName =
            getStoredAccount()?.name || localStorage.getItem("playerName")
        if (savedName) {
            name = savedName
        } else {
            nameInput?.focus()
        }
    })

    onDestroy(() => clearTimeout(feedbackTimer))

    const onsubmit = async (event: SubmitEvent) => {
        event.preventDefault()

        if (!hasName) {
            focusName()
            return
        }

        const trimmed = name.trim()
        localStorage.setItem("playerName", trimmed)
        const storedAccount = getStoredAccount()
        if (storedAccount && storedAccount.name !== trimmed) {
            void saveAccountName(trimmed)
        }

        const shareData = {
            title: "Beat Me at Boggle",
            text: `${message}\n${shareLink}`,
        }

        try {
            if (navigator.canShare?.(shareData)) {
                await navigator.share(shareData)
            } else {
                await navigator.clipboard.writeText(shareData.text)
                showFeedback("Copied!")
            }
        } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") {
                return
            }
            showFeedback("Couldn't share, try again")
        }
    }
</script>

<Sheet
    title="Challenge a friend"
    onclose={() => (challengeManager.showChallenge = false)}
>
    <form class="stack" {onsubmit}>
        <label class="stack">
            <input
                bind:this={nameInput}
                bind:value={name}
                oninput={clearFeedback}
                autocomplete="nickname"
                placeholder="Your name"
                type="text"
            />
        </label>

        <div class="preview">
            <MessageBubble>
                <span class="bubble-text">
                    {#if hasName}
                        <span class="name">{name}</span>
                    {:else}
                        <button
                            type="button"
                            class="name blank"
                            onclick={focusName}
                        >
                            your name
                        </button>
                    {/if}
                    has challenged<br />you to a game of Boggle
                </span>
            </MessageBubble>
        </div>

        <button type="submit" aria-disabled={!hasName} class="button primary">
            {buttonText}
        </button>
    </form>
</Sheet>

<style>
    form {
        --stack-space: var(--space-5);
        inline-size: min(100%, var(--measure-narrow));
        margin-inline: auto;
    }

    .preview {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        block-size: 5rem;
        padding: var(--space-2);
    }

    .bubble-text {
        display: block;
        min-inline-size: 14rem;
    }

    .name {
        display: inline;
        border-block-end: var(--border-width) solid transparent;
    }

    .blank {
        border-block-end: var(--border-width) dashed var(--color-surface);
        font-style: italic;
    }

    .button {
        align-self: flex-end;
    }
</style>
