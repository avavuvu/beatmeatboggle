<script lang="ts">
    import { goto } from "$app/navigation"
    import {
        PUBLIC_DICE,
        DICE_LABELS,
        type BoardSize,
        type Dice,
    } from "$lib/board/settings"
    import BoardInput from "./BoardInput.svelte"

    type PracticeFormData = {
        size: BoardSize
        time: number
        dice: Dice | "custom"
    }

    let preset: "weekday" | "weekend" | "edited" = $state("weekday")

    const WEEKDAY_PRESET: PracticeFormData = {
        size: 4,
        time: 3,
        dice: "word",
    }

    const WEEKEND_PRESET: PracticeFormData = {
        size: 4,
        time: 4,
        dice: "word",
    }

    let formData: PracticeFormData = $state({
        size: 4,
        time: 3,
        dice: "word",
    })

    let customBoard = $state(Array.from("abcdefghijklmnopqrstuvwxy"))

    const submit = (e: SubmitEvent) => {
        e.preventDefault()
        const params = new URLSearchParams({
            size: String(formData.size),
            time: String(formData.time),
            dice: formData.dice,
        })
        if (formData.dice === "custom") {
            const letters = customBoard
                .slice(0, formData.size * formData.size)
                .map((letter) => letter || "a")
            params.set("override", letters.join(""))
        } else {
            const seed = Date.now()
            params.set("seed", seed.toString())
        }

        goto(`/practice/play?${params}`)
    }
</script>

<form class="center stack" onsubmit={submit}>
    <div class="stack section">
        <h2>Preset</h2>
        <div class="radio">
        <input
            type="radio"
            id="weekday"
            name="preset"
            value="weekday"
            bind:group={preset}
            oninput={() =>
                (formData = JSON.parse(JSON.stringify(WEEKDAY_PRESET)))}
        />
        <label for="weekday">Weekday</label>
        <input
            type="radio"
            id="weekend"
            name="preset"
            value="weekend"
            bind:group={preset}
            oninput={() =>
                (formData = JSON.parse(JSON.stringify(WEEKEND_PRESET)))}
        />
        <label for="weekend">Weekend</label>
        <input
            type="radio"
            id="edited"
            name="preset"
            value="edited"
            bind:group={preset}
            oninput={() =>
                (formData = JSON.parse(JSON.stringify(WEEKEND_PRESET)))}
        />
        <label for="edited">Custom</label>
        </div>
    </div>

    {#if preset === "edited"}
        <div class="stack">
            <div class="time stack">
                <h2>Time</h2>
                <input
                    type="range"
                    name="time"
                    id="time"
                    min="1"
                    max="10"
                    bind:value={formData.time}
                />
                <div>
                    {formData.time} minute{formData.time === 1 ? "" : "s"}
                </div>
            </div>

            <div class="stack section">
                <h2>Board</h2>
                <div class="board-options">
                    <div class="stack section">
                        <h3>Size</h3>
                        <div class="radio">
                            <input
                                type="radio"
                                id="4x4"
                                name="size"
                                value={4}
                                bind:group={formData.size}
                            />
                            <label for="4x4">4x4</label>
                            <input
                                type="radio"
                                id="5x5"
                                name="size"
                                value={5}
                                bind:group={formData.size}
                            />
                            <label for="5x5">5x5</label>
                        </div>
                    </div>

                    <div class="stack section">
                        <h3>Dice</h3>
                        <div class="radio">
                            {#each PUBLIC_DICE as dice}
                                <input
                                    type="radio"
                                    id={dice}
                                    name="dice"
                                    value={dice}
                                    bind:group={formData.dice}
                                />
                                <label for={dice}>{DICE_LABELS[dice].name}</label>
                            {/each}
                            <input
                                type="radio"
                                id="custom"
                                name="dice"
                                value="custom"
                                bind:group={formData.dice}
                            />
                            <label for="custom">Custom board</label>
                        </div>
                    </div>
                </div>
            </div>

            {#if formData.dice === "custom"}
                <div class="custom-board">
                    <BoardInput size={formData.size} bind:letters={customBoard} />
                </div>
            {:else}
                <section class="dice-description">
                    <p>{DICE_LABELS[formData.dice].description}</p>
                </section>
            {/if}
        </div>
    {/if}

    <div class="play">
        <input type="submit" class="link" value="Play!" />
    </div>
</form>

<style>
    form {
        --stack-space: var(--space-5);
    }

    .section {
        --stack-space: var(--space-2);
    }

    h2,
    h3 {
        text-align: center;
    }

    .time {
        --stack-space: var(--space-2);
        align-items: center;
        text-align: center;

        & input {
            inline-size: min(100%, var(--measure-narrow));
        }
    }

    .board-options {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--space-4);
    }

    .radio {
        display: grid;
        grid-template-columns: 1.15em auto;
        gap: var(--space-2);
        line-height: 1.1;
        justify-content: center;
    }

    .custom-board {
        --board-input-gap: var(--space-1);
        inline-size: 12rem;
        block-size: 12rem;
        margin-inline: auto;
        font-size: var(--text-xl);
        font-weight: bold;
    }

    .dice-description {
        min-block-size: 12rem;
        font-style: italic;
    }

    .play {
        display: flex;
        justify-content: center;
    }
</style>
