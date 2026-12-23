<script lang="ts">
    import { placeName, searchPlaces } from "$lib/wrapped/places"
    import type { Place } from "$lib/wrapped/types"

    const {
        places,
        label,
        onchoose,
        onactivate,
        loading = false,
    }: {
        places: Place[]
        label: string
        onchoose: (place: Place) => void
        onactivate?: () => void
        loading?: boolean
    } = $props()

    let query = $state("")
    let open = $state(false)
    let highlighted = $state(0)

    const trimmed = $derived(query.trim())
    const results = $derived(searchPlaces(places, trimmed))
    const showDropdown = $derived(open && trimmed.length > 0)

    $effect(() => {
        results
        highlighted = 0
    })

    const pick = (place: Place) => {
        onchoose(place)
        query = ""
        open = false
        highlighted = 0
    }

    const onKeyDown = (event: KeyboardEvent) => {
        if (!showDropdown) return
        if (event.key === "ArrowDown") {
            event.preventDefault()
            if (results.length > 0) highlighted = (highlighted + 1) % results.length
        } else if (event.key === "ArrowUp") {
            event.preventDefault()
            if (results.length > 0)
                highlighted = (highlighted - 1 + results.length) % results.length
        } else if (event.key === "Enter") {
            if (results[highlighted]) {
                event.preventDefault()
                pick(results[highlighted])
            }
        } else if (event.key === "Escape") {
            event.preventDefault()
            open = false
        }
    }
</script>

<div class="place-search">
    <label>
        {label}
        <input
            type="search"
            autocomplete="off"
            bind:value={query}
            onfocus={() => {
                open = true
                onactivate?.()
            }}
            oninput={() => {
                open = true
                onactivate?.()
            }}
            onblur={() => {
                open = false
            }}
            onkeydown={onKeyDown}
        />
    </label>

    {#if showDropdown}
        <div class="dropdown">
            {#if loading}
                <div class="status">Loading…</div>
            {:else if results.length === 0}
                <div class="status">No matches found</div>
            {:else}
                {#each results as place, index (placeName(place))}
                    <button
                        type="button"
                        class="option"
                        class:highlighted={index === highlighted}
                        onmousedown={(event) => {
                            event.preventDefault()
                        }}
                        onclick={() => {
                            pick(place)
                        }}
                        onmouseenter={() => {
                            highlighted = index
                        }}
                    >
                        {placeName(place)}
                    </button>
                {/each}
            {/if}
        </div>
    {/if}
</div>

<style>
    .place-search {
        position: relative;
    }

    label {
        display: block;
    }

    input {
        inline-size: 100%;
    }

    .dropdown {
        position: absolute;
        inset-inline: 0;
        inset-block-start: 100%;
        z-index: var(--z-dropdown);
        max-block-size: 15rem;
        overflow-y: auto;
        border: var(--border-width) solid var(--color-border);
        border-block-start: 0;
        background-color: var(--color-surface);
    }

    .status,
    .option {
        padding: 0.375rem var(--space-2);
    }

    .status {
        font-size: var(--text-sm);
    }

    .option {
        display: block;
        inline-size: 100%;
        text-align: start;

        &:hover,
        &.highlighted {
            background-color: var(--color-foreground);
            color: var(--color-surface);
        }
    }
</style>
