<script lang="ts">
    import Tile from "./Tile.svelte"
    import { splitIntoTiles } from "$lib/board/grid"

    const {
        word,
        tileDelay = 150,
        maximumTileSize = "7rem",
        isCentred = true,
        isPlayful = true,
    }: {
        word: string
        tileDelay?: number
        maximumTileSize?: string
        isCentred?: boolean
        isPlayful?: boolean
    } = $props()

    const ROTATIONS = [-24, 18, -12, 30, -20, 14]

    const tiles = $derived(
        splitIntoTiles(word.toLowerCase()).map((letter, index) => ({
            letter: letter.toUpperCase(),
            index,
            rotation: ROTATIONS[index % ROTATIONS.length],
            delay: index * tileDelay,
        }))
    )
</script>

<svg
    viewBox="0 0 {tiles.length} 1"
    style="--tile-count: {tiles.length}; --maximum-tile-size: {maximumTileSize};"
    class:centred={isCentred}
    class:playful={isPlayful}
    role="img"
    aria-label={word}
>
    {#each tiles as { letter, index, rotation, delay } (index)}
        <g transform={`translate(${index}, 0)`}>
            <g style="--r: {rotation}deg; --tile-delay: {delay}ms;">
                <Tile char={letter} selected={false} />
            </g>
        </g>
    {/each}
</svg>

<style>
    svg {
        display: block;
        inline-size: min(100%, calc(var(--tile-count) * var(--maximum-tile-size)));

        &.centred {
            margin-inline: auto;
        }
    }

    g > g {
        transform-origin: center;
        transform-box: fill-box;
        animation: tile-appear 120ms var(--ease-out) backwards;
        animation-delay: var(--tile-delay);
    }

    svg.playful g > g {
        opacity: 0;
        animation: tile-fade-in 350ms var(--ease-spring) forwards;
        animation-delay: var(--tile-delay);
    }

    @keyframes tile-appear {
        from {
            opacity: 0;
            transform: scale(0.9);
        }
    }

    @keyframes tile-fade-in {
        0% {
            opacity: 0;
            transform: rotate(var(--r));
        }
        25% {
            opacity: 1;
            transform: rotate(var(--r));
        }
        100% {
            opacity: 1;
            transform: rotate(0deg);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        g > g,
        svg.playful g > g {
            opacity: 1;
            animation: none;
        }
    }
</style>
