<script lang="ts">
    let {
        heading,
        optionOff,
        optionOn,
        description,
        checked = $bindable(false),
        compact = false,
        onchange = undefined,
    }: {
        heading: string
        optionOff?: string
        optionOn: string
        description?: string
        checked?: boolean
        compact?: boolean
        onchange?: (checked: boolean) => void
    } = $props()

    const id = $props.id()
</script>

{#if !compact}
    <h2>{heading}</h2>
{/if}

{#if description}
    <p class="description">{description}</p>
{/if}

<div
    class:compact
    class="setting"
>
    {#if !compact}
        <label class="option-off" for={id}>
            {optionOff}
        </label>
    {/if}
    <label class="switch">
        <input
            type="checkbox"
            {id}
            bind:checked
            onchange={() => onchange?.(checked)}
        />
        <span class="slider"></span>
    </label>
    <label class="option-on" for={id}>
        {optionOn}
    </label>
</div>

<style>
    .switch {
        position: relative;
        display: inline-block;
        inline-size: 3.75rem;
        block-size: 2.125rem;

        & input {
            opacity: 0;
            inline-size: 0;
            block-size: 0;
        }
    }

    .slider {
        position: absolute;
        inset: 0;
        cursor: pointer;
        background-color: var(--color-surface);
        border: var(--border-width) solid var(--color-border);
        transition: background-color var(--duration) var(--ease-in-out);

        &::before {
            position: absolute;
            content: "";
            inline-size: 1.625rem;
            block-size: 1.625rem;
            inset-inline-start: 3px;
            inset-block-end: 3px;
            background-color: var(--color-foreground);
            transition:
                transform var(--duration) var(--ease-in-out),
                background-color var(--duration) var(--ease-in-out);
        }
    }

    .description {
        font-style: italic;
    }

    .setting {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: center;
        gap: var(--space-2);
        block-size: var(--space-7);
        margin-block-end: var(--space-2);
        text-align: center;

        &.compact {
            display: flex;
            grid-template-columns: unset;
        }

        &:has(input:checked) .option-on,
        &:has(input:not(:checked)) .option-off {
            text-decoration: underline;
        }
    }

    .option-off,
    .option-on {
        cursor: pointer;
    }

    input:checked + .slider {
        background-color: var(--color-foreground);

        &::before {
            transform: translateX(1.625rem);
            background-color: var(--color-surface);
        }
    }

    input:focus-visible + .slider {
        outline: var(--focus-ring-width) solid var(--focus-ring-color);
        outline-offset: var(--focus-ring-offset);
    }
</style>
