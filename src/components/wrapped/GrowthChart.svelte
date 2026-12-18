<script lang="ts">
    import type { GrowthPoint } from "$lib/wrapped/types"
    import { scrub } from "$lib/wrapped/scroll"

    const { points }: { points: GrowthPoint[] } = $props()

    const WIDTH = 600
    const HEIGHT = 200

    const max = $derived(Math.max(1, ...points.map(({ games }) => games)))
    const x = (index: number) => (index / Math.max(1, points.length - 1)) * WIDTH
    const y = (games: number) => HEIGHT - (games / max) * HEIGHT

    const line = $derived(
        points.map(({ games }, index) => `${x(index)},${y(games)}`).join(" ")
    )

    let hovered = $state<number | null>(null)

    const hover = (event: PointerEvent) => {
        const { left, width } = (
            event.currentTarget as SVGSVGElement
        ).getBoundingClientRect()
        const ratio = (event.clientX - left) / width
        hovered = Math.min(
            points.length - 1,
            Math.max(0, Math.round(ratio * (points.length - 1)))
        )
    }

    const formatDate = (dateKey: string) => dateKey.split("-").slice(1).join("-")
</script>

<figure class="growth" {@attach scrub}>
    <svg
        viewBox="0 -8 {WIDTH} {HEIGHT + 16}"
        role="img"
        onpointermove={hover}
        onpointerleave={() => (hovered = null)}
    >
        <line class="baseline" x1="0" y1={HEIGHT} x2={WIDTH} y2={HEIGHT} />
        <polyline class="series" points={line} pathLength="1" />

        {#if hovered !== null}
            {@const point = points[hovered]}
            <line class="crosshair" x1={x(hovered)} y1="0" x2={x(hovered)} y2={HEIGHT} />
            <circle class="marker" cx={x(hovered)} cy={y(point.games)} r="8" />
        {/if}
    </svg>

    <figcaption class="axis">
        <span>{formatDate(points[0]?.dateKey)}</span>
        {#if hovered !== null}
            <span class="tooltip">{formatDate(points[hovered].dateKey)}: {points[hovered].games}</span>
        {/if}
        <span>{formatDate(points.at(-1)?.dateKey!)}</span>
    </figcaption>
</figure>

<style>
    svg {
        width: 100%;
        overflow: visible;
        touch-action: pan-y;
    }

    .series {
        fill: none;
        stroke: var(--color-foreground);
        stroke-width: 4;
        stroke-linejoin: round;
        stroke-dasharray: 1;
        animation: path-draw 1000ms linear paused both;
        animation-delay: calc(-1ms * clamp(0, var(--p) * 1000, 999));
    }

    @keyframes path-draw {
        from {
            stroke-dashoffset: 1;
        }
        to {
            stroke-dashoffset: 0;
        }
    }

    .baseline,
    .crosshair {
        stroke: var(--color-muted);
        stroke-width: 1;
        vector-effect: non-scaling-stroke;
    }

    .marker {
        fill: var(--color-foreground);
        stroke: var(--color-surface);
        stroke-width: 2;
        vector-effect: non-scaling-stroke;
    }

    .axis {
        display: flex;
        justify-content: space-between;
        color: var(--color-foreground);
    }

    .tooltip {
        color: var(--color-foreground);
    }
</style>
