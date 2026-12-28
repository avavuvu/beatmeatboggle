<script lang="ts">
    import type { Attachment } from "svelte/attachments"
    import { HINTED_MAXIMUM_PERCENT } from "$lib/puzzle/puzzle"

    const { onconfirm, oncancel }: { onconfirm: () => void, oncancel: () => void } = $props()

    const openDialog: Attachment<HTMLDialogElement> = (element) => {
        element.showModal()
    }
</script>

<dialog
    {@attach openDialog}
    aria-labelledby="hint-warning"
    oncancel={(event) => {
        event.preventDefault()
        oncancel()
    }}
>
    <p id="hint-warning">
        Using a hint limits this puzzle to {HINTED_MAXIMUM_PERCENT}%.
    </p>
    <div class="actions">
        <button type="button" class="button primary" onclick={oncancel}>Keep trying</button>
        <button type="button" class="button" onclick={onconfirm}>Use hint</button>
    </div>
</dialog>

<style>
    dialog {
        margin: auto;
        inline-size: min(24rem, calc(100vw - 2 * var(--space-4)));
        border: 2px solid var(--color-border);
        padding: var(--space-4);
        background-color: var(--color-surface);
        color: var(--color-foreground);
    }

    p {
        text-align: center;
    }

    .actions {
        display: flex;
        justify-content: center;
        gap: var(--space-3);
        margin-block-start: var(--space-4);
    }
</style>
