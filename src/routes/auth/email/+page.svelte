<script lang="ts">
    import { goto } from "$app/navigation"
    import { page } from "$app/state"
    import Head from "@/styling/Head.svelte"
    import TextBlock from "@/styling/TextBlock.svelte"
    import { syncAccount } from "$lib/account"
    import { getPlayerId } from "$lib/session"

    let status = $state<"signing-in" | "error">("signing-in")

    $effect(() => {
        const email = page.url.searchParams.get("email")
        const code = page.url.searchParams.get("code")
        if (!email || !code) {
            status = "error"
            return
        }

        fetch("/auth/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, code, playerId: getPlayerId() }),
        })
            .then(async (response) => {
                if (!response.ok) {
                    status = "error"
                    return
                }
                await syncAccount()
                await goto("/account", { replaceState: true })
            })
            .catch(() => {
                status = "error"
            })
    })
</script>

<Head title="Sign in" />

<TextBlock title="Sign in">
    {#if status === "signing-in"}
        <p>Signing you in…</p>
    {:else}
        <p>That sign-in link is invalid or has expired.</p>
        <p><a href="/account">Request a new sign-in code</a></p>
    {/if}
</TextBlock>
