<script lang="ts">
    import {
        LOGO_LETTERS,
        LOGO_STROKE,
        LOGO_TAIL,
        LOGO_VIEWBOX,
    } from "$lib/wrapped/logo"
    import { onScroll } from "$lib/wrapped/scroll"
    import { cubicOut } from "svelte/easing"
    import { Tween } from "svelte/motion"

    const LETTERS_BOTTOM = 288
    const STRETCH_EASE = 200
    const TIP = 0.6
    const DASH = 1500

    const intro = new Tween(0, { duration: 500, easing: cubicOut })
    let b: SVGPathElement | undefined = $state()
    let logoDrawn = $state(false)

    const WORDMARK = "WRAPPED"
    const WORDMARK_WIDTH = 716
    const LETTER_STEP_MS = 80
    const wordmark = [...WORDMARK].map((letter, index) => ({
        letter,
        x: ((index + 0.5) * WORDMARK_WIDTH) / WORDMARK.length,
        rotation: Math.random() * 72 - 36,
    }))

    let tail: SVGSVGElement | undefined = $state()
    let width = $state(0)
    let height = $state(0)
    let drawn = $state(0)

    const scale = $derived(width / LOGO_VIEWBOX.width)

    const smoothstep = (t: number) =>
        t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)

    const line = $derived.by(() => {
        if (width === 0) return null

        const bottom = Math.max(...LOGO_TAIL.map(([, y]) => y))
        const eased = [0]
        for (let y = 1; y <= Math.ceil(bottom); y++) {
            eased.push(eased[y - 1] + smoothstep((y - LETTERS_BOTTOM) / STRETCH_EASE))
        }
        const easedAt = (y: number) => {
            const floor = Math.floor(y)
            const next = eased[Math.min(floor + 1, eased.length - 1)]
            return eased[floor] + (next - eased[floor]) * (y - floor)
        }

        const natural = (bottom - LOGO_VIEWBOX.y) * scale
        const extra =
            Math.max(0, height - LOGO_STROKE * scale - natural) / easedAt(bottom)

        const points = LOGO_TAIL.map(([x, y]) => ({
            x: (x - LOGO_VIEWBOX.x) * scale,
            y: (y - LOGO_VIEWBOX.y) * scale + extra * easedAt(y),
        }))

        const lengths = [0]
        const lowestSoFar = [points[0].y]
        for (let index = 1; index < points.length; index++) {
            const previous = points[index - 1]
            const point = points[index]
            lengths.push(
                lengths[index - 1] + Math.hypot(point.x - previous.x, point.y - previous.y)
            )
            lowestSoFar.push(Math.max(lowestSoFar[index - 1], point.y))
        }

        return {
            ys: points.map(({ y }) => y),
            points: points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "),
            lengths,
            lowestSoFar,
            total: lengths.at(-1)!,
        }
    })

    const measureDrawn = () => {
        if (!tail || !line) return
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            drawn = line.total
            return
        }

        const tip = innerHeight * TIP - tail.getBoundingClientRect().top
        let low = 0
        let high = line.lowestSoFar.length - 1
        if (line.lowestSoFar[0] > tip) {
            drawn = 0
            return
        }
        while (low < high) {
            const middle = (low + high + 1) >> 1
            if (line.lowestSoFar[middle] <= tip) low = middle
            else high = middle - 1
        }

        const next = low + 1
        const rise = next < line.ys.length ? line.ys[next] - line.ys[low] : 0
        const fraction = rise > 0 ? Math.min(1, (tip - line.ys[low]) / rise) : 0
        drawn =
            line.lengths[low] +
            (next < line.lengths.length
                ? (line.lengths[next] - line.lengths[low]) * fraction
                : 0)
    }

    $effect(() => {
        if (!b) return
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            intro.set(1, { duration: 0 })
            logoDrawn = true
            return
        }
        const end = DASH - b.getTotalLength()
        let frame = 0
        const wait = () => {
            if (parseFloat(getComputedStyle(b!).strokeDashoffset) <= end) {
                intro.target = 1
                logoDrawn = true
            } else frame = requestAnimationFrame(wait)
        }
        wait()
        return () => cancelAnimationFrame(frame)
    })

    $effect(() => {
        const parent = tail?.parentElement
        if (!parent) return
        const observer = new ResizeObserver(() => {
            width = parent.clientWidth
            height = parent.clientHeight
        })
        observer.observe(parent)
        return () => observer.disconnect()
    })

    $effect(() => {
        if (!line) return
        measureDrawn()
        return onScroll(measureDrawn)
    })
</script>

<svg class="tail" bind:this={tail} {width} {height} aria-hidden="true">
    {#if line}
        <polyline
            points={line.points}
            stroke-width={LOGO_STROKE * scale}
            stroke-dasharray={line.total}
            stroke-dashoffset={line.total - drawn * intro.current}
        />
    {/if}
</svg>

<svg
    class="letters"
    viewBox="{LOGO_VIEWBOX.x} {LOGO_VIEWBOX.y} {LOGO_VIEWBOX.width} {LOGO_VIEWBOX.height}"
    aria-hidden="true"
>
    <defs>
        {#each LOGO_LETTERS as { centre }, index}
            <mask id="wrapped-logo-{index}" maskUnits="userSpaceOnUse">
                {#if index === LOGO_LETTERS.length - 1}
                    <path class="reveal" d={centre} bind:this={b} />
                {:else}
                    <path class="reveal" d={centre} />
                {/if}
            </mask>
        {/each}
    </defs>
    {#each LOGO_LETTERS as { fill }, index}
        <path class="letter" d={fill} mask="url(#wrapped-logo-{index})" />
    {/each}
</svg>

<svg
    class="wordmark"
    class:drawn={logoDrawn}
    viewBox="{LOGO_VIEWBOX.x} 0 {LOGO_VIEWBOX.width} 150"
    aria-hidden="true"
>
    {#each wordmark as { letter, x, rotation }, index}
        <text
            {x}
            y="140"
            style="--r: {rotation}deg; animation-delay: {index * LETTER_STEP_MS}ms;"
        >
            {letter}
        </text>
    {/each}
</svg>

<style>
    .tail {
        position: absolute;
        top: 0;
        left: 0;
        pointer-events: none;
        overflow: visible;
    }

    .tail polyline {
        fill: none;
        stroke: var(--color-foreground);
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .letters {
        position: relative;
        display: block;
        width: 100%;
    }

    .letter {
        fill: var(--color-foreground);
    }

    .wordmark {
        position: relative;
        display: block;
        width: 100%;
    }

    .wordmark text {
        font-family: var(--default-font-family);
        font-size: 165px;
        fill: var(--color-foreground);
        stroke: var(--color-surface);
        stroke-width: 24;
        stroke-linejoin: round;
        paint-order: stroke;
        text-anchor: middle;
        opacity: 0;
        transform-origin: center;
        transform-box: fill-box;
    }

    .wordmark.drawn text {
        animation: letter-in 350ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }

    @keyframes letter-in {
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

    .reveal {
        fill: none;
        stroke: white;
        stroke-width: 36;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-dasharray: 1500;
        stroke-dashoffset: 1500;
        animation: draw 2.5s ease-in-out forwards;
    }

    @keyframes draw {
        0% {
            stroke-dashoffset: 1500;
        }
        100% {
            stroke-dashoffset: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .reveal {
            animation: none;
            stroke-dashoffset: 0;
        }

        .wordmark text,
        .wordmark.drawn text {
            animation: none;
            opacity: 1;
        }
    }
</style>
