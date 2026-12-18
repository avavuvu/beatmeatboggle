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

<div class="relative">
    <label class="block">
        {label}
        <input
            class="w-full border border-border bg-surface px-2 py-1"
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
        <div
            class="absolute left-0 right-0 top-full z-20 border border-t-0 bg-surface max-h-60 overflow-y-auto"
        >
            {#if loading}
                <div class="px-2 py-1.5 text-sm">Loading…</div>
            {:else if results.length === 0}
                <div class="px-2 py-1.5 text-sm">No matches found</div>
            {:else}
                {#each results as place, index (placeName(place))}
                    <button
                        type="button"
                        class="block w-full text-left px-2 py-1.5 cursor-pointer {index ===
                        highlighted
                            ? 'bg-foreground text-surface'
                            : 'hover:bg-foreground hover:text-surface'}"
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
