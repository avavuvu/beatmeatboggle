<script lang="ts">
    import type { Snippet } from "svelte"
    import type { PatronTier } from "$lib/server/session"
    import { logoutAccount } from "$lib/account"
    import JoinPatreon from "@/JoinPatreon.svelte"
    import PageShell from "./PageShell.svelte"

    const {
        title,
        tier,
        fullName,
        thumbUrl,
        kickback,
        featureAction,
        featureNoun,
        children,
    }: {
        title: string
        tier: PatronTier | null
        fullName: string | null
        thumbUrl: string | null
        kickback: boolean
        featureAction: string
        featureNoun: string
        children: Snippet
    } = $props()
</script>

<PageShell {title}>
    {#snippet actions()}
        {#if !tier}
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
    {/snippet}

    <div class="stack">
        {#if fullName}
            <div class="greeting">
                <p>Hi {fullName}!</p>
                {#if thumbUrl}
                    <img
                        src={thumbUrl}
                        alt="{fullName}'s profile picture"
                    />
                {/if}
            </div>
        {/if}

        {#if kickback || tier !== "paid"}
            <div class="flow">
                {#if kickback}
                    <p>You must subscribe to {featureAction}.</p>
                    <p><JoinPatreon {tier} /></p>
                {:else if tier === "free"}
                    <p>
                        You're connected but not yet a member.
                        <JoinPatreon {tier} /> to {featureAction}.
                    </p>
                {:else if !tier}
                    <p>{featureNoun} are available to Patreon supporters.</p>
                    <p>
                        If you like my work, please consider subscribing! It
                        would mean a lot.
                    </p>
                    <p>
                        <a class="link" href="/auth/login">Connect with Patreon</a>
                    </p>
                {/if}
            </div>
        {/if}

        <div class:locked={tier !== "paid"}>
            {@render children()}
        </div>
    </div>
</PageShell>

<style>
    .greeting {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: var(--space-4);

        & p {
            font-weight: bold;
        }

        & img {
            block-size: var(--space-8);
            border: var(--border-width) solid var(--color-border);
            padding: var(--space-2);
        }
    }

    .locked {
        opacity: 0.5;
    }
</style>
