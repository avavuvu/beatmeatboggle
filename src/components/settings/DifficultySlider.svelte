<script lang="ts">
    import type { Difficulty } from "$lib/Preferences.svelte"

    const OPTIONS: Array<{
        value: Difficulty
        label: string
        description: string
    }> = [
        {
            value: "standard",
            label: "Standard",
            description:
                "By default, you are awarded points if you find a word that Ava doesn't find.",
        },
        {
            value: "fairFight",
            label: "Fair fight",
            description:
                "Unique word bonuses are distributed fairly between you and Ava.",
        },
        {
            value: "hard",
            label: "Hard",
            description:
                "Only four or more letter words can be played, Ava's three letter words will still count."
        },
    ]

    const {
        value,
        onchange,
    }: {
        value: Difficulty
        onchange: (value: Difficulty) => void
    } = $props()

    const name = $props.id()

    const selectedIndex = $derived(
        Math.max(
            0,
            OPTIONS.findIndex((option) => option.value === value)
        )
    )
</script>

<fieldset class="difficulty">
    <legend class="heading">Difficulty</legend>
    <div class="descriptions">
        {#each OPTIONS as option (option.value)}
            <p
                class="description"
                class:active={option.value === value}
                aria-hidden={option.value !== value}
            >
                {option.description}
            </p>
        {/each}
    </div>

    <div class="track" style:--index={selectedIndex}>
        <div class="thumb" aria-hidden="true"></div>
        {#each OPTIONS as option (option.value)}
            <label class="option">
                <input
                    type="radio"
                    {name}
                    value={option.value}
                    checked={value === option.value}
                    onchange={() => onchange(option.value)}
                />
                <span>{option.label}</span>
            </label>
        {/each}
    </div>
</fieldset>

<style>
    .difficulty {
        border: 0;
        padding: 0;
        margin: 0;
    }

    .heading {
        padding: 0;
        font-weight: bold;
    }

    .descriptions {
        display: grid;
    }

    .description {
        grid-area: 1 / 1;
        font-style: italic;
        visibility: hidden;

        &.active {
            visibility: visible;
        }
    }

    .track {
        position: relative;
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        margin-block: var(--space-2);
        padding: 3px;
        border: var(--border-width) solid var(--color-border);
        background-color: var(--color-surface);
    }

    .thumb {
        position: absolute;
        inset-block: 3px;
        inset-inline-start: 3px;
        inline-size: calc((100% - 6px) / 3);
        background-color: var(--color-foreground);
        transform: translateX(calc(var(--index) * 100%));
        transition: transform var(--duration) var(--ease-in-out);
        pointer-events: none;
    }

    .option {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        min-block-size: calc(2.125rem - 6px);
        padding: var(--space-1) var(--space-2);
        cursor: pointer;
        text-align: center;
        transition: color var(--duration) var(--ease-in-out);

        & input {
            position: absolute;
            opacity: 0;
            inline-size: 0;
            block-size: 0;
        }

        &:has(input:checked) {
            color: var(--color-surface);
            text-decoration: underline;
            text-underline-offset: 0.15em;
        }

        &:has(input:focus-visible) {
            outline: var(--focus-ring-width) solid var(--focus-ring-color);
            outline-offset: var(--focus-ring-offset);
        }
    }
</style>
