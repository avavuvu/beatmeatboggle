<script lang="ts">
    import Tile from "@/Tile.svelte"
    import { scrubOver } from "$lib/wrapped/scroll"

    const PATH_STEP_MS = 75
    const START = 0.55
    const END = 0.1

    const {
        size,
        letters,
        path = [],
    }: { size: number; letters: string[]; path?: number[] } = $props()

    const total = $derived(PATH_STEP_MS * path.length)

    const cell = (position: number) => ({
        x: position % size,
        y: Math.floor(position / size),
    })

    const centre = (position: number) => {
        const { x, y } = cell(position)
        return { x: x + 0.5, y: y + 0.5 }
    }

    const segments = $derived(
        path.slice(1).map((position, index) => {
            const from = centre(path[index])
            const to = centre(position)
            return { x1: from.x, y1: from.y, x2: to.x, y2: to.y }
        })
    )
</script>

<svg
    class="board"
    viewBox="0 0 {size} {size}"
    role="img"
    aria-label="{size}x{size} board"
    style="--total: {total};"
    {@attach scrubOver(START - END, START)}
>
    {#each letters as letter, index}
        {@const { x, y } = cell(index)}
        <g transform="translate({x}, {y})">
            <Tile char={letter.toUpperCase()} selected={false} />
        </g>
    {/each}

    {#each path as position, step}
        {@const { x, y } = cell(position)}
        <g transform="translate({x}, {y})">
            <g class="path-tile" style="--step-start: {step * PATH_STEP_MS};">
                <Tile char={letters[position].toUpperCase()} selected />
            </g>
        </g>
    {/each}

    {#if path.length > 0}
        {@const end = centre(path.at(-1)!)}
        <circle
            class="pointer"
            style="--step-start: {(path.length - 1) * PATH_STEP_MS};"
            cx={end.x}
            cy={end.y}
            r="0.1"
        />
    {/if}

    {#each segments as segment, step}
        <line
            class="draw-line"
            style="--step-start: {step * PATH_STEP_MS};"
            pathLength="1"
            stroke-width="0.002rem"
            {...segment}
        />
    {/each}
</svg>

<style>
    .board {
        inline-size: min(100%, 31.25rem);
        margin-inline: auto;
        display: block;
        user-select: none;
    }

    .path-tile,
    .pointer,
    .draw-line {
        animation-play-state: paused;
        animation-fill-mode: both;
        animation-duration: 75ms;
        animation-timing-function: linear;
        animation-delay: calc(
            -1ms * clamp(0, var(--p) * var(--total) - var(--step-start), 74)
        );
    }

    .path-tile,
    .pointer {
        animation-name: path-fade-in;
    }

    .pointer {
        fill: var(--color-foreground);
    }

    .draw-line {
        stroke: var(--color-foreground);
        stroke-dasharray: 1;
        animation-name: path-draw;
        pointer-events: none;
    }

    @keyframes path-fade-in {
        from {
            opacity: 0;
        }
    }

    @keyframes path-draw {
        from {
            stroke-dashoffset: 1;
        }
        to {
            stroke-dashoffset: 0;
        }
    }
</style>
