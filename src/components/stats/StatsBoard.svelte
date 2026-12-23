<script lang="ts">
    import Tile from "@/Tile.svelte"
    import { getCell } from "$lib/board/grid"

    const {
        size,
        letters,
        path = null,
    }: {
        size: number
        letters: string[]
        path?: ReadonlyArray<number> | null
    } = $props()

    const cells = $derived(
        letters.map((letter, index) => ({
            ...getCell(index, size),
            index,
            char: letter.toUpperCase(),
        }))
    )

    const selected = $derived(new Set(path ?? []))

    const points = $derived(
        (path ?? []).map((position) => {
            const { x, y } = getCell(position, size)
            return { x: x + 0.5, y: y + 0.5 }
        })
    )

    const segments = $derived(
        points.slice(1).map((to, index) => {
            const from = points[index]
            return { x1: from.x, y1: from.y, x2: to.x, y2: to.y }
        })
    )
</script>

<svg
    class="grid"
    viewBox="0 0 {size} {size}"
    role="img"
    aria-label="{size}x{size} board"
>
    {#each cells as { x, y, index, char }}
        <g transform="translate({x}, {y})">
            <Tile {char} selected={selected.has(index)} />
        </g>
    {/each}

    {#each segments as segment}
        <line
            class="path-line"
            stroke-width="0.002rem"
            {...segment}
        />
    {/each}

    {#if points.length > 0}
        {@const end = points.at(-1)!}
        <circle class="path-end" cx={end.x} cy={end.y} r="0.1" />
    {/if}
</svg>

<style>
    .grid {
        inline-size: 100%;
        margin-inline: auto;
        user-select: none;
    }

    .path-line {
        stroke: var(--color-foreground);
        pointer-events: none;
    }

    .path-end {
        fill: var(--color-foreground);
        pointer-events: none;
    }
</style>
