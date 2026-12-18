<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import JoinPatreon from "@/JoinPatreon.svelte"
    import type { PatronTier } from "$lib/server/session"
    import PracticeForm from "@/PracticeForm.svelte"
    import { page } from "$app/state"
    import { hydrateAccount, logoutAccount } from "$lib/account"
    import { onMount } from "svelte"

    const {
        data,
    }: {
        data: {
            tier: PatronTier | null
            fullName: string | null
            thumbUrl: string | null
            error: string | null
        }
    } = $props()

    const kickback = $derived(page.url.searchParams.get("kickback") !== null)

    onMount(() => {
        if (data.tier !== null) hydrateAccount(true)
    })
</script>

<Head title="Practice" description="Play unlimited Boggle" />

<div class="text-foreground max-w-4xl my-10 mx-auto px-4">
    <span class="inline-flex justify-between gap-[2ch] w-full">
        <span class="inline-flex gap-[2ch] flex-wrap">
            <h1 class="px-2 font-bold">Practice</h1>
            <a href="/" class="underline">Return Home</a>
        </span>

        {#if !data.tier}
            <a class="underline" href="/account">Sign in</a>
        {:else}
            <button
                type="button"
                class="underline cursor-pointer"
                onclick={async () => {
                    await logoutAccount()
                    window.location.href = "/"
                }}
            >
                Sign out
            </button>
        {/if}
    </span>

    <main class="border p-4">
        {#if data.fullName}
            <div class="pb-4 flex justify-between gap-[2ch] h-24">
                <p class="font-bold">Hi {data.fullName}!</p>
                {#if data.thumbUrl}
                    <img
                        class="border p-2"
                        src={data.thumbUrl}
                        alt="{data.fullName}'s profile picture"
                    />
                {/if}
            </div>
        {/if}

        <div class="py-4">
            {#if kickback}
                <p>You must subscribe to play practice games.</p>
                <p>
                    <JoinPatreon tier={data.tier} />
                </p>
            {:else}
                {#if data.tier === "free"}
                    <p>You're connected but not yet a member.</p>
                    <JoinPatreon tier={data.tier} />
                    <span> to play practice games.</span>
                {:else if !data.tier}
                    <p>Practice games are available to Patreon supporters.</p>
                    <p>
                        If you like my work, please consider subscribing! It
                        would mean a lot.
                    </p>
                    <a class="underline" href="/auth/login"
                        >Connect with Patreon</a
                    >
                {/if}
            {/if}
        </div>

        <div style:opacity={data.tier !== "paid" ? 0.5 : 1}>
            <PracticeForm />
        </div>
    </main>
</div>
