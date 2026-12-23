<script lang="ts">
    import type { Snippet } from "svelte"
    import PageShell from "@/ui/PageShell.svelte"

    const {
        children,
        title,
    }: {
        children: Snippet
        title: string
    } = $props()
</script>

<PageShell {title} width="prose" prose>
    {@render children()}
</PageShell>
