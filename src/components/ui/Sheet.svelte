<script lang="ts">
    import type { Snippet } from "svelte"
    import { wipeDown } from "$lib/transitions"

    const {
        title,
        dialog = false,
        onclose,
        actions,
        children,
    }: {
        title: string
        dialog?: boolean
        onclose?: () => void
        actions?: Snippet
        children: Snippet
    } = $props()

    const headingId = $props.id()
</script>

<div
    in:wipeDown
    class="sheet"
    role={dialog ? "dialog" : undefined}
    aria-modal={dialog ? "true" : undefined}
    aria-labelledby={dialog ? headingId : undefined}
>
    <header class="sheet-header">
        <h2 id={headingId}>{title}</h2>
        {#if onclose}
            <button type="button" class="link" onclick={onclose}>Close</button>
        {/if}
    </header>

    <div class="sheet-body stack">
        {@render children()}

        {#if actions}
            <div class="sheet-actions cluster">
                {@render actions()}
            </div>
        {/if}
    </div>
</div>

<style>
    .sheet {
        display: flex;
        flex-direction: column;
        inline-size: 100%;
        block-size: 100%;
        overflow-y: auto;
        padding: var(--space-3);
        background-color: var(--color-surface);
    }

    .sheet-header {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: var(--space-4);
    }

    .sheet-body {
        --stack-space: var(--space-5);
        flex: 1;
        justify-content: center;
        padding-block: var(--space-4);
    }

    .sheet-actions {
        --cluster-justify: flex-end;
        --cluster-align: baseline;
    }
</style>
