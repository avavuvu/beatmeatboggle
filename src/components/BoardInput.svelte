<script lang="ts">
    let {
        size,
        letters = $bindable(),
    }: {
        size: number
        letters: string[]
    } = $props()

    const uid = $props.id()

    const inputId = (index: number) => `${uid}-tile-${index}`

    const focusTile = (index: number) => {
        if (index < 0 || index >= size * size) return

        const input = document.getElementById(
            inputId(index)
        ) as HTMLInputElement | null
        input?.focus()
        input?.select()
    }

    const oninput = (index: number) => (event: Event) => {
        const input = event.currentTarget as HTMLInputElement
        const letter = input.value
            .toLowerCase()
            .replace(/[^a-z]/g, "")
            .slice(-1)

        letters[index] = letter
        input.value = letter

        if (letter) {
            focusTile(index + 1)
        }
    }

    const onkeydown = (index: number) => (event: KeyboardEvent) => {
        switch (event.key) {
            case "Backspace":
                if (letters[index] === "") {
                    event.preventDefault()
                    focusTile(index - 1)
                }
                break
            case "ArrowLeft":
                event.preventDefault()
                focusTile(index - 1)
                break
            case "ArrowRight":
                event.preventDefault()
                focusTile(index + 1)
                break
            case "ArrowUp":
                event.preventDefault()
                focusTile(index - size)
                break
            case "ArrowDown":
                event.preventDefault()
                focusTile(index + size)
                break
        }
    }
</script>

<div
    class="board-input"
    style:grid-template-rows="repeat({size}, 1fr)"
    style:grid-template-columns="repeat({size}, 1fr)"
>
    {#each { length: size * size }, i}
        <div class="tile">
            <label for={inputId(i)}>
                <input
                    id={inputId(i)}
                    size="1"
                    type="text"
                    inputmode="text"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    maxlength="1"
                    value={letters[i]}
                    oninput={oninput(i)}
                    onkeydown={onkeydown(i)}
                    onfocus={(event) => event.currentTarget.select()}
                />
                {#if letters[i] === "q"}
                    <span>u</span>
                {/if}
            </label>
        </div>
    {/each}
</div>

<style>
    .board-input {
        display: grid;
        gap: var(--board-input-gap, 0);
        block-size: 100%;
    }

    .tile {
        aspect-ratio: 1;
        min-inline-size: 0;
        border: var(--border-width) solid var(--color-surface);
        background-color: var(--color-board);
        transition: background-color var(--duration-fast) var(--ease-in-out);

        &:focus-within {
            background-color: var(--color-muted);
        }
    }

    label {
        display: inline-flex;
        justify-content: center;
        align-items: center;
        inline-size: 100%;
        block-size: 100%;
        min-block-size: 0;
        color: var(--color-tile-letter);
        text-align: center;
    }

    input {
        border: 0;
        padding: 0;
        background-color: transparent;
        color: inherit;
        text-align: center;
        text-transform: uppercase;

        &:focus-visible {
            outline: none;
        }
    }
</style>
