<script lang="ts">
    import { onMount } from "svelte"
    import { page } from "$app/state"
    import { getPlayerId } from "$lib/session"
    import Head from "@/styling/Head.svelte"
    import PageShell from "@/ui/PageShell.svelte"
    import Toggle from "@/settings/Toggle.svelte"
    import {
        deleteAccount,
        getStoredAccount,
        hasSignedInCookie,
        logoutAccount,
        saveAccountName,
        setMarketingOptIn,
        syncAccount,
        type StoredAccount,
    } from "$lib/account"

    let account = $state<StoredAccount | null>(null)
    let displayName = $state("")
    let email = $state("")
    let code = $state("")
    let step = $state<"email" | "code">("email")
    let busy = $state(false)
    let message = $state<string | null>(null)
    let confirmingDelete = $state(false)

    onMount(async () => {
        if (page.url.searchParams.get("error") === "patreon_linked") {
            message = "That Patreon account is already linked to a different account."
        }
        account = getStoredAccount()
        displayName = account?.name ?? ""
        if (account || hasSignedInCookie()) {
            account = await syncAccount()
            displayName = account?.name ?? ""
        }
    })

    const requestCode = async (event: SubmitEvent) => {
        event.preventDefault()
        if (busy) return
        busy = true
        message = null

        try {
            const response = await fetch("/api/auth/code", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            })
            if (!response.ok) {
                message =
                    response.status === 400
                        ? "Please enter a valid email address."
                        : "Could not send a code right now. Please try again."
                return
            }
            step = "code"
            code = ""
        } catch {
            message = "Could not send a code right now. Please try again."
        } finally {
            busy = false
        }
    }

    const submitCode = async (event: SubmitEvent) => {
        event.preventDefault()
        if (busy) return
        busy = true
        message = null

        try {
            const response = await fetch("/auth/email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, code: code.trim(), playerId: getPlayerId() }),
            })
            if (!response.ok) {
                message = "That code didn't work. Check your email or request a new one."
                return
            }
            account = await syncAccount()
            displayName = account?.name ?? ""
            step = "email"
            email = ""
            code = ""
        } catch {
            message = "Could not sign in right now. Please try again."
        } finally {
            busy = false
        }
    }

    const submitName = async (event: SubmitEvent) => {
        event.preventDefault()
        if (!account || busy) return
        busy = true
        message = null

        const saved = await saveAccountName(displayName)
        if (saved === undefined) {
            message = "Could not update your name."
        } else {
            account = { ...account, name: saved }
            displayName = saved ?? ""
            message = "Name updated."
        }
        busy = false
    }

    const toggleMarketing = async (checked: boolean) => {
        if (!account) return
        const previous = account.marketingOptIn
        account = { ...account, marketingOptIn: checked }
        const ok = await setMarketingOptIn(checked)
        if (!ok && account) {
            account = { ...account, marketingOptIn: previous }
            message = "Could not update email preference."
        }
    }

    const handleLogout = async () => {
        if (busy) return
        busy = true
        await logoutAccount()
        account = null
        confirmingDelete = false
        message = null
        busy = false
    }

    const handleDelete = async () => {
        if (busy) return
        busy = true
        const ok = await deleteAccount()
        if (ok) {
            account = null
            confirmingDelete = false
            message = "Your account has been deleted."
        } else {
            message = "Could not delete your account right now."
        }
        busy = false
    }
</script>

<Head title="Account" />

<PageShell title="Account">
    <div class="center stack">
            {#if account}
                <div class="stack status">
                    <p>
                        {#if account.email}
                            Signed in as <strong>{account.email}</strong>.
                        {:else if account.name}
                            Signed in as <strong>{account.name}</strong>.
                        {:else}
                            Signed in.
                        {/if}
                    </p>
                    <p>
                        {#if account.patreonLinked}
                            Patreon connected at the <strong>{account.tier === "paid" ? "supporter" : "free"}</strong> tier
                            {#if account.tier === "free"}
                                <a class="link" href="/auth/login">Refresh Patreon</a>
                            {/if}
                        {:else}
                            <a class="link" href="/auth/login">Connect Patreon</a>
                        {/if}
                    </p>
                </div>

                <form class="stack form" onsubmit={submitName}>
                    <label class="stack field">
                        <span class="small">Display name</span>
                        <div class="name-row">
                            <input
                                class="name-input"
                                type="text"
                                autocomplete="nickname"
                                maxlength="40"
                                placeholder="Your name"
                                bind:value={displayName}
                            />
                            <button
                                type="submit"
                                class="button"
                                disabled={busy || displayName.trim() === (account.name ?? "")}
                            >
                                Save
                            </button>
                        </div>
                    </label>
                </form>

                <div class="email-updates">
                    <Toggle
                        heading="Email updates"
                        optionOff="Off"
                        optionOn="On"
                        description="Occasional updates from Ava about Beat Me at Boggle."
                        checked={account.marketingOptIn}
                        onchange={toggleMarketing}
                    />
                </div>

                <div class="cluster actions">
                    <button
                        type="button"
                        class="link"
                        onclick={handleLogout}
                        disabled={busy}
                    >
                        Sign out
                    </button>
                    {#if !confirmingDelete}
                        <button
                            type="button"
                            class="link muted"
                            onclick={() => (confirmingDelete = true)}
                            disabled={busy}
                        >
                            Delete account
                        </button>
                    {/if}
                </div>

                {#if confirmingDelete}
                    <div class="stack confirm-delete">
                        <p class="small">
                            Delete your account? Your games stay anonymous, but your sign-in and email
                            preferences will be removed.
                        </p>
                        <div class="cluster">
                            <button
                                type="button"
                                class="link confirm"
                                onclick={handleDelete}
                                disabled={busy}
                            >
                                Yes, delete account
                            </button>
                            <button
                                type="button"
                                class="link muted"
                                onclick={() => (confirmingDelete = false)}
                                disabled={busy}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                {/if}
            {:else if step === "email"}
                <p class="note">
                    Sign in to save your history and sync your games across devices.
                </p>

                <form class="stack form" onsubmit={requestCode}>
                    <label class="stack field">
                        <span class="small">Email</span>
                        <input
                            class="email-input"
                            type="email"
                            autocomplete="email"
                            placeholder="you@example.com"
                            required
                            bind:value={email}
                        />
                    </label>

                    <div class="cluster">
                        <button
                            type="submit"
                            class="link"
                            disabled={busy}
                        >
                            {busy ? "Sending..." : "Send sign-in code"}
                        </button>
                        <span class="muted">or</span>
                        <a class="link" href="/auth/login">Sign in with Patreon</a>
                    </div>
                </form>
            {:else}
                <p class="note">
                    Sent a 6-digit code to <strong>{email}</strong>. Type it below or open the link in
                    the email.
                </p>

                <form class="stack form" onsubmit={submitCode}>
                    <label class="stack field">
                        <span class="small">6-digit code</span>
                        <input
                            class="code-input"
                            type="text"
                            inputmode="numeric"
                            autocomplete="one-time-code"
                            maxlength="6"
                            placeholder="000000"
                            required
                            bind:value={code}
                        />
                    </label>

                    <div class="cluster">
                        <button
                            type="submit"
                            class="link"
                            disabled={busy}
                        >
                            {busy ? "Signing in..." : "Sign in"}
                        </button>
                        <button
                            type="button"
                            class="link muted"
                            onclick={() => {
                                step = "email"
                                message = null
                            }}
                            disabled={busy}
                        >
                            Use a different email
                        </button>
                    </div>
                </form>
            {/if}

            {#if message}
                <p class="small note">{message}</p>
            {/if}
        </div>
</PageShell>

<style>
    .status {
        --stack-space: var(--space-1);
    }

    .email-updates,
    .actions {
        padding-block-start: var(--space-2);
    }

    .confirm-delete {
        --stack-space: var(--space-2);
        border: var(--border-width) solid var(--color-border);
        padding: var(--space-3);
    }

    .confirm {
        font-weight: bold;
    }

    .note {
        font-style: italic;
    }

    .form {
        --stack-space: var(--space-3);
    }

    .field {
        --stack-space: var(--space-1);
    }

    .email-input,
    .name-input {
        inline-size: 100%;
    }

    .name-row {
        display: flex;
        gap: var(--space-2);
    }

    .code-input {
        inline-size: 10rem;
        letter-spacing: 0.1em;
        text-align: center;
    }
</style>
