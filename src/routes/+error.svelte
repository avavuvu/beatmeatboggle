<script lang="ts">
    import { page } from "$app/state"
    import Head from "@/styling/Head.svelte"
    import TileWord from "@/TileWord.svelte"
    import { contactEmail } from "$lib/constants"

    const { error: renderingError }: { error?: App.Error | Error } = $props()

    const error = $derived(renderingError ?? page.error)
    const isNotFound = $derived(page.status === 404)
    const message = $derived(
        error?.message ?? (isNotFound ? "Not Found" : "An error has occurred")
    )
</script>

<Head title={isNotFound ? "Not Found" : "Error"} />

<div class="page">
    <div class="heading">
        <TileWord word={isNotFound ? "404" : "ERROR"} />
    </div>

    <main>
        <div class="message flow">
            <h1>{message}</h1>
            <p>
                If you think something is broken, feel free to <a
                    class="link"
                    href="mailto:{contactEmail}">email me</a
                > at {contactEmail}
            </p>
        </div>
        <div class="choice-bar">
            <a href="/">Return Home</a>
            <a href="/play">Play Today's Game</a>
        </div>
    </main>

    {#if !isNotFound}
        <details class="panel">
            <summary>
                <span>ERROR {page.status}:</span>
                <span class="muted">details</span>
            </summary>
            <code>{JSON.stringify(error)}</code>
        </details>
    {/if}
</div>

<style>
    .heading {
        padding: 0 var(--space-2) var(--space-5);
    }

    main {
        border: var(--border-width) solid var(--color-border);
    }

    .message {
        --flow-space: var(--space-3);
        padding: var(--space-4);
    }

    details {
        margin-block: var(--space-4);
    }

    code {
        display: block;
        padding-block-start: var(--space-2);
        word-break: break-all;
    }
</style>
