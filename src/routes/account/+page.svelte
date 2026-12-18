<script lang="ts">
    import { onMount } from "svelte"
    import { page } from "$app/state"
    import { getPlayerId } from "$lib/session"
    import Head from "@/styling/Head.svelte"
    import Toggle from "@/settings/Toggle.svelte"
    import {
        deleteAccount,
        getStoredAccount,
        hasSignedInCookie,
        logoutAccount,
        setMarketingOptIn,
        syncAccount,
        type StoredAccount,
    } from "$lib/account"

    let account = $state<StoredAccount | null>(null)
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
        if (account || hasSignedInCookie()) account = await syncAccount()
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
            step = "email"
            email = ""
            code = ""
        } catch {
            message = "Could not sign in right now. Please try again."
        } finally {
            busy = false
        }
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

<div class="text-foreground max-w-4xl my-10 mx-auto px-4">
    <span class="inline-flex gap-4 w-full">
        <h1 class="px-2 font-bold">Account</h1>
        <a href="/" class="underline">Return Home</a>
    </span>

    <main class="border p-4">
        <div class="max-w-lg mx-auto flex flex-col gap-4">
            {#if account}
                <div class="flex flex-col gap-1">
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
                            Patreon connected at the <span class="font-bold">{account.tier === "paid" ? "supporter" : "free"}</span> tier
                            {#if account.tier === "free"}
                                <a class="underline text-foreground" href="/auth/login">Refresh Patreon</a>
                            {/if}
                        {:else}
                            <a class="underline text-foreground" href="/auth/login">Connect Patreon</a>
                        {/if}
                    </p>
                </div>

                <div class="pt-2">
                    <Toggle
                        heading="Email updates"
                        optionOff="Off"
                        optionOn="On"
                        description="Occasional updates from Ava about Beat Me at Boggle."
                        checked={account.marketingOptIn}
                        onchange={toggleMarketing}
                    />
                </div>

                <div class="flex gap-4 flex-wrap pt-2">
                    <button
                        type="button"
                        class="underline cursor-pointer"
                        onclick={handleLogout}
                        disabled={busy}
                    >
                        Sign out
                    </button>
                    {#if !confirmingDelete}
                        <button
                            type="button"
                            class="underline cursor-pointer text-muted"
                            onclick={() => (confirmingDelete = true)}
                            disabled={busy}
                        >
                            Delete account
                        </button>
                    {/if}
                </div>

                {#if confirmingDelete}
                    <div class="border p-3 flex flex-col gap-2">
                        <p class="text-sm">
                            Delete your account? Your games stay anonymous, but your sign-in and email
                            preferences will be removed.
                        </p>
                        <div class="flex gap-4">
                            <button
                                type="button"
                                class="underline cursor-pointer font-bold"
                                onclick={handleDelete}
                                disabled={busy}
                            >
                                Yes, delete account
                            </button>
                            <button
                                type="button"
                                class="underline cursor-pointer text-muted"
                                onclick={() => (confirmingDelete = false)}
                                disabled={busy}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                {/if}
            {:else if step === "email"}
                <p class="italic">
                    Sign in to save your history and sync your games across devices.
                </p>

                <form class="flex flex-col gap-3" onsubmit={requestCode}>
                    <label class="flex flex-col gap-1">
                        <span class="text-sm">Email</span>
                        <input
                            class="w-full border border-border px-2 py-1 bg-surface"
                            type="email"
                            autocomplete="email"
                            placeholder="you@example.com"
                            required
                            bind:value={email}
                        />
                    </label>

                    <div class="flex items-center gap-4 flex-wrap">
                        <button
                            type="submit"
                            class="underline cursor-pointer"
                            disabled={busy}
                        >
                            {busy ? "Sending..." : "Send sign-in code"}
                        </button>
                        <span class="text-muted">or</span>
                        <a class="underline" href="/auth/login">Sign in with Patreon</a>
                    </div>
                </form>
            {:else}
                <p class="italic">
                    Sent a 6-digit code to <strong>{email}</strong>. Type it below or open the link in
                    the email.
                </p>

                <form class="flex flex-col gap-3" onsubmit={submitCode}>
                    <label class="flex flex-col gap-1">
                        <span class="text-sm">6-digit code</span>
                        <input
                            class="w-40 border border-border px-2 py-1 bg-surface text-center tracking-widest"
                            type="text"
                            inputmode="numeric"
                            autocomplete="one-time-code"
                            maxlength="6"
                            placeholder="000000"
                            required
                            bind:value={code}
                        />
                    </label>

                    <div class="flex items-center gap-4 flex-wrap">
                        <button
                            type="submit"
                            class="underline cursor-pointer"
                            disabled={busy}
                        >
                            {busy ? "Signing in..." : "Sign in"}
                        </button>
                        <button
                            type="button"
                            class="underline cursor-pointer text-muted"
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
                <p class="text-sm italic">{message}</p>
            {/if}
        </div>
    </main>
</div>
