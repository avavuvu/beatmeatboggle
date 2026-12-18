<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import TextBlock from "@/styling/TextBlock.svelte"
    import type { ActionData, PageData } from "./$types"

    const { data, form }: { data: PageData; form: ActionData } = $props()
</script>

<Head title="Unsubscribe" />

<TextBlock title="Unsubscribe">
    {#if form?.unsubscribed}
        <p>You've been unsubscribed from Beat Me at Boggle email updates.</p>
        <p>You can turn them back on anytime in <a href="/account">your account</a>.</p>
    {:else if data.valid}
        <form method="POST">
            <button type="submit" class="underline cursor-pointer">Unsubscribe</button>
        </form>
    {:else}
        <p>That unsubscribe link isn't valid.</p>
        <p>You can manage email updates in <a href="/account">your account</a>.</p>
    {/if}
</TextBlock>
