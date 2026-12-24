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
        kickback,
        featureAction,
        featureNoun,
        children,
    }: {
        title: string
        tier: PatronTier | null
        fullName: string | null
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
            <p class="greeting">Hi {fullName}!</p>
        {/if}

        {#if kickback || tier !== "paid"}
            <div class="flow">
                {#if kickback}
                    <p>You must subscribe to {featureAction}.</p>
                    <p><JoinPatreon {tier} /></p>
                {:else if tier === "free"}
                    <p>
                        {featureNoun} are available to Patreon supporters.
                        <JoinPatreon {tier} /> to {featureAction}.
                    </p>
                {:else if !tier}
                    <p>{featureNoun} are available to Patreon supporters.</p>
                    <p>
                        If you like my work, please consider subscribing! It
                        would mean a lot.
                    </p>
                    <p>
                        <JoinPatreon {tier} /> or
                        <a class="link" href="/auth/login">connect with Patreon</a>.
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
        font-weight: bold;
    }

    .locked {
        opacity: 0.5;
    }
</style>
