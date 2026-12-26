<script lang="ts">
    import type { PatronTier } from "$lib/server/session"
    import JoinPatreon from "@/JoinPatreon.svelte"
    import PageShell from "@/ui/PageShell.svelte"
    import { tryUnlockWithPasscode } from "$lib/puzzle/access"

    const {
        tier,
        onunlock,
    }: {
        tier: PatronTier | null
        onunlock: () => void
    } = $props()

    let passcode = $state("")
    let error = $state("")

    const submit = (event: SubmitEvent) => {
        event.preventDefault()
        error = ""

        if (tryUnlockWithPasscode(passcode)) {
            onunlock()
            return
        }

        error = "Wrong passcode."
    }
</script>

<PageShell title="Puzzle Beta" width="form">
    {#snippet actions()}
        {#if !tier}
            <a class="link" href="/account">Sign in</a>
        {/if}
    {/snippet}

    <div class="stack">
        <div class="flow">
            <p>
                Puzzle is currently in beta for Patreon supporters and beta testers.
            </p>
            <p>
                <JoinPatreon {tier} />{#if !tier}
                    {" "}or <a class="link" href="/auth/login">connect with Patreon</a>.
                {/if}
            </p>
        </div>

        <hr />

        <form class="stack" onsubmit={submit}>
            <label for="puzzle-passcode">Have a beta passcode?</label>
            <div class="passcode-row">
                <input
                    id="puzzle-passcode"
                    type="text"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    bind:value={passcode}
                />
                <button type="submit" class="button primary">Enter</button>
            </div>
            {#if error}
                <p class="error">{error}</p>
            {/if}
        </form>
    </div>
</PageShell>

<style>
    .passcode-row {
        display: flex;
        gap: var(--space-2);

        & input {
            flex: 1;
            min-inline-size: 0;
        }
    }

    .error {
        font-style: italic;
    }
</style>
