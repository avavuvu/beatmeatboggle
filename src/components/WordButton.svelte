<script lang="ts">
    const {
        word,
        selected,
        onclick,
        inverted = false,
        uppercase = false,
    }: {
        word: string
        selected: boolean
        onclick: () => void
        inverted?: boolean
        uppercase?: boolean
    } = $props()

    const displayWord = $derived(uppercase ? word.toUpperCase() : word.toLowerCase())
</script>

<button
    class:selected
    class:inverted
    {onclick}
>
    <span
        class="define"
        style={selected ? `max-width: calc(${word.length}ch + 6rem)` : ""}
    >
        define "
    </span>
    <span>{displayWord}</span>
    <span class:collapsed={!selected}>"</span>
</button>

<style>
    button {
        display: inline-flex;
        overflow: hidden;
        transition:
            background-color var(--duration) var(--ease-out),
            color var(--duration) var(--ease-out);
    }

    .define {
        max-width: 0;
        overflow: hidden;
        white-space: nowrap;
        transition: max-width var(--duration) var(--ease-in-out);
    }

    .collapsed {
        max-inline-size: 0;
    }

    .selected {
        text-decoration: underline;
        background-color: var(--color-foreground);
        color: var(--color-surface);

        &.inverted {
            background-color: var(--color-surface);
            color: var(--color-foreground);
        }
    }
</style>
