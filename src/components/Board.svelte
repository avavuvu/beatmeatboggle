<script module lang="ts">
    const getShownAngle = (element: SVGGElement) => {
        const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform)
        return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI
    }

    const getShortestTurn = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180

    const turnToNearestUpright = (element: SVGGElement, target: number) => {
        const shown = getShownAngle(element)

        element.style.transition = "none"
        element.style.transform = `rotate(${shown}deg)`
        element.getBoundingClientRect()
        element.style.transition = ""
        element.style.transform = `rotate(${shown + getShortestTurn(shown, target)}deg)`
    }
</script>

<script lang="ts">
    import type { Attachment } from "svelte/attachments"
    import Tile from "./Tile.svelte"
    import { getCell, rotateGrid, rotateIndex, type Grid } from "$lib/board/grid"
    import { createPointerInput } from "$lib/board/pointerInput"

    const {
        canAnimate,
        grid,
        path,
        isInteractive,
        isGameOver = false,
        isPaused = false,
        ontile,
        onslideend,
        highlightPath = null,
        turns = 0,
        usedTiles = null,
    }: {
        canAnimate: boolean
        grid: Grid
        path: ReadonlyArray<number>
        isInteractive: boolean
        isGameOver?: boolean
        isPaused?: boolean
        ontile: (index: number) => void
        onslideend: () => void
        highlightPath?: Array<number> | null
        turns?: number
        usedTiles?: ReadonlySet<number> | null
    } = $props()

    const displayGrid = $derived(rotateGrid(grid, turns))

    const boardRotation = $derived(turns * 90)

    const keepUpright: Attachment<SVGGElement> = (element) => {
        const target = -boardRotation

        if (!element.style.transform) {
            element.style.transform = `rotate(${target}deg)`
            return
        }

        turnToNearestUpright(element, target)
    }


    const pointer = createPointerInput({
        getGrid: () => displayGrid,
        isEnabled: () => isInteractive,
        ontile: (displayIndex) => ontile(rotateIndex(displayIndex, grid.size, -turns)),
        onslideend: () => onslideend(),
    })

    const activePath = $derived(highlightPath ?? path)

    const activeTileCount = $derived(
        grid.letters.filter((letter) => letter !== null).length
    )

    const shuffledOrder = $derived(
        Array.from({ length: activeTileCount }, (_, index) => index).sort(
            () => Math.random() - 0.5
        )
    )

    const tileAnimationDuration = 200

    const MAXIMUM_UPRIGHT_OFFSET = 150

    const cells = $derived.by(() => {
        let tileOrder = 0

        return grid.letters.flatMap((letter, index) => {
            if (letter === null) {
                return []
            }

            const { x, y } = getCell(index, grid.size)
            const firstAnimationDelay = canAnimate
                ? shuffledOrder[tileOrder] * tileAnimationDuration
                : 0
            const secondAnimationDelay = canAnimate
                ? tileAnimationDuration * activeTileCount + 400 + (x + y) * 100
                : 0

            tileOrder += 1

            return [
                {
                    x,
                    y,
                    letter: letter.toUpperCase(),
                    index,
                    firstAnimationDelay,
                    secondAnimationDelay,
                    uprightDelay: Math.random() * MAXIMUM_UPRIGHT_OFFSET,
                },
            ]
        })
    })

    const line = $derived(
        activePath.map((position) => {
            const { x, y } = getCell(position, grid.size)
            return { x: x + 0.5, y: y + 0.5 }
        })
    )

    const lineWindows = $derived(
        line.slice(0, -1).map((_, start) => line.slice(start, start + 2))
    )

    let svgElement: SVGSVGElement | undefined = $state()

    const getTouchBounds = (): DOMRect => {
        return svgElement!.getBoundingClientRect()
    }

    const releaseCapture = (event: PointerEvent & { currentTarget: SVGSVGElement }) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
        }
        pointer.releasePointer(event)
    }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<svg
    bind:this={svgElement}
    viewBox="0 0 {grid.size} {grid.size}"
    class:game-over={isGameOver}
    class:showing-path={highlightPath !== null}
    class:paused={isPaused}
    onpointerdown={(event) => {
        if (pointer.pressPointer(event, getTouchBounds())) {
            event.currentTarget.setPointerCapture(event.pointerId)
        }
    }}
    onpointermove={(event) => pointer.movePointer(event, getTouchBounds())}
    onpointerup={releaseCapture}
    onpointercancel={releaseCapture}
>
    <g class="board-turn" style="transform: rotate({boardRotation}deg);">
        {#each cells as { x, y, letter, index, firstAnimationDelay, secondAnimationDelay, uprightDelay } (index)}
            <!-- svelte-ignore attribute_global_event_reference -->
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <g
                transform={`translate(${x}, ${y})`}
                style="--board-delay: {secondAnimationDelay}ms;"
                class:can-animate={canAnimate}
                class:spent={usedTiles !== null && !usedTiles.has(index) && !path.includes(index)}
            >
                <g
                    style="--r: {Math.random() * 72 -
                        36}deg; --tile-delay: {firstAnimationDelay}ms;"
                >
                    <g
                        class="tile-upright"
                        style:--upright-delay="{uprightDelay}ms"
                        {@attach keepUpright}
                    >
                        <Tile char={letter} selected={path.includes(index)} />
                    </g>
                </g>
            </g>
        {/each}

        {#key highlightPath}
            {#each highlightPath ?? [] as position, order}
                {@const { x, y } = getCell(position, grid.size)}
                <g transform={`translate(${x}, ${y})`}>
                    <g class="path-tile" style="--order: {order};">
                        <g
                            class="tile-upright"
                            style:--upright-delay="{Math.random() * MAXIMUM_UPRIGHT_OFFSET}ms"
                            {@attach keepUpright}
                        >
                            <Tile
                                char={(grid.letters[position] ?? "").toUpperCase()}
                                selected
                            />
                        </g>
                    </g>
                </g>
            {/each}

            {#if line.length > 0}
                {@const end = line.at(-1)!}
                <circle
                    class="draw-pointer"
                    class:fade-in={highlightPath !== null}
                    style="--order: {line.length - 1};"
                    cx={end.x}
                    cy={end.y}
                    r="0.1"
                >
                </circle>
            {/if}

            {#each lineWindows as [{ x: x1, y: y1 }, { x: x2, y: y2 }], segment}
                <line
                    class="draw-line"
                    class:drawing={highlightPath !== null}
                    style="--order: {segment};"
                    pathLength="1"
                    stroke-width="0.002rem"
                    {x1}
                    {y1}
                    {x2}
                    {y2}
                >
                </line>
            {/each}
        {/key}
    </g>
</svg>

<style>
    svg {
        --path-step: 75ms;
        touch-action: none;
        inline-size: 100%;
        block-size: 100%;

        &.game-over {
            opacity: 0.4;
            pointer-events: none;
            transition: opacity var(--duration-slow) ease;

            &.showing-path {
                opacity: 1;
            }
        }

        &.paused {
            filter: blur(24px);
            pointer-events: none;
            transition: filter 300ms ease;
        }
    }

    .draw-pointer {
        fill: var(--color-foreground);
    }

    .draw-line {
        stroke: var(--color-foreground);
    }

    .fade-in,
    .path-tile {
        animation: path-fade-in var(--path-step) linear backwards;
        animation-delay: calc(var(--path-step) * var(--order));
    }

    .drawing {
        stroke-dasharray: 1;
        animation: path-draw var(--path-step) linear backwards;
        animation-delay: calc(var(--path-step) * var(--order));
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
    }

    line {
        pointer-events: none;
    }

    .board-turn {
        transform-box: view-box;
        transform-origin: 50% 50%;
        transition: transform 300ms ease;
    }

    .tile-upright {
        transform-box: fill-box;
        transform-origin: 50% 50%;
        transition: transform var(--duration-slow) var(--ease-spring)
            calc(250ms + var(--upright-delay, 0ms));
    }

    g {
        cursor: pointer;
        user-select: none;
        touch-action: none;
    }

    :global(.can-animate rect) {
        animation: tile-click-in 300ms ease backwards;
        animation-delay: var(--board-delay);
    }

    :global(.can-animate text) {
        animation: text-click-in 300ms ease backwards;
        animation-delay: var(--board-delay);
    }

    .spent {
        --color-board: color-mix(in srgb, var(--color-foreground) 10%, var(--color-surface));
        --color-tile-letter: color-mix(in srgb, var(--color-foreground) 45%, var(--color-surface));
    }

    g.can-animate > g {
        opacity: 0;
        animation: tile-fade-in 350ms var(--ease-spring) forwards;
        transform-origin: center;
        transform-box: fill-box;
        animation-delay: var(--tile-delay);
    }

    @keyframes tile-click-in {
        from {
            fill: var(--color-surface);
            stroke: var(--color-foreground);
        }
    }

    @keyframes text-click-in {
        from {
            fill: var(--color-foreground);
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
</style>
