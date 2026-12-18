<script lang="ts">
    const { tier }: { tier: string | null } = $props()
</script>

<a
    class="underline"
    href="https://www.patreon.com/2722716/join"
    target="_blank"
    rel="noopener"
>
    Join on Patreon
</a>
{#if tier}
    <span class="text-muted">
        (<a class="underline" href="/auth/login">already subscribed?</a>)
    </span>
{/if}
