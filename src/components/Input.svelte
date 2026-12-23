<script lang="ts">
    import { getKeyAction, type InputAction } from "$lib/board/keyboard"

    const {
        isEnabled,
        ondispatch,
        onrotate,
    }: {
        isEnabled: boolean
        ondispatch: (action: InputAction) => void
        onrotate: (turns: number) => void
    } = $props()

    const handleKeydown = (event: KeyboardEvent) => {
        if (!isEnabled) {
            return
        }

        const action = getKeyAction(event)
        if (!action) {
            return
        }

        event.preventDefault()

        if (action.type === "rotate") {
            onrotate(action.turns)
            return
        }

        ondispatch(action)
    }
</script>

<svelte:window onkeydown={handleKeydown} />
