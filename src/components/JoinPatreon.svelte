<script lang="ts">
    const { tier }: { tier: string | null } = $props()
</script>

<a
    class="link"
    href="https://www.patreon.com/2722716/join"
    target="_blank"
    rel="noopener"
>
    Join on Patreon
</a>
{#if tier}
    <span class="muted">
        (<a class="link" href="/auth/login">already subscribed?</a>)
    </span>
{/if}
