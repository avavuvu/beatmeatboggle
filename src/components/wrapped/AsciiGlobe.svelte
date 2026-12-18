<script lang="ts">
    import Globe from "ascii-globe"
    import { facing } from "$lib/wrapped/places"
    import { isReducedMotion, onScroll, scrollProgress, stickyProgress } from "$lib/wrapped/scroll"
    import { untrack } from "svelte"
    import { cubicInOut } from "svelte/easing"
    import { Tween } from "svelte/motion"

    const {
        pins = [],
        focus,
        track = undefined,
    }: {
        pins?: Array<[lat: number, long: number]>
        focus: [lat: number, long: number] | null
        track?: HTMLElement
    } = $props()

    const SIZE = 1.4
    const COLUMNS = new Globe({ size: SIZE }).render(0).indexOf("\n")
    const LAND = "BOGGLE"
    const SPIN = 720

    let frame: HTMLDivElement | undefined = $state()
    let progress = $state(0)
    let anchor = $state(1)

    $effect(() => {
        const node = track ?? frame
        if (!node) return
        const read = () => (progress = track ? stickyProgress(track) : scrollProgress(node))
        read()
        return onScroll(read)
    })

    const turn = new Tween<[number, number]>([0, 0], { duration: 1200, easing: cubicInOut })
    let placed = false

    $effect(() => {
        if (!focus) return
        const [horizontal, vertical] = facing(focus)
        untrack(() => {
            if (!placed) {
                placed = true
                turn.set([horizontal, vertical], { duration: 0 })
                return
            }
            const visible = turn.current[0] + SPIN * (progress - anchor)
            anchor = progress
            const delta = ((((horizontal - visible) % 360) + 540) % 360) - 180
            if (visible !== turn.current[0]) {
                turn.set([visible, turn.current[1]], { duration: 0 })
            }
            turn.set([visible + delta, vertical], {
                duration: isReducedMotion() ? 0 : 1200,
            })
        })
    })

    let cell = 0

    const globe = $derived(
        new Globe({
            size: SIZE,
            pins: [...(focus ? [focus] : []), ...pins].map(([lat, long]) => ({ lat, long })),
            format: (type, length) => {
                const start = cell
                cell += length
                if (type === 0) return " ".repeat(length)
                if (type === 1) return `<span class="water">${"-".repeat(length)}</span>`
                if (type === 2) {
                    let letters = ""
                    for (let at = start; at < start + length; at++)
                        letters += LAND[(at % COLUMNS) % LAND.length]
                    return `<span class="land">${letters}</span>`
                }
                const isFocus = focus !== null && type === 3
                return `<span class="${isFocus ? "focus" : "pin"}">${"@".repeat(length)}</span>`
            },
        })
    )

    const text = $derived.by(() => {
        cell = 0
        return globe.render([turn.current[0] + SPIN * (progress - anchor), turn.current[1]])
    })
</script>

<div class="frame" style="--columns: {COLUMNS};" bind:this={frame}>
    <pre aria-hidden="true">{@html text}</pre>
</div>

<style>
    .frame {
        container-type: inline-size;
        width: 100%;
    }

    pre {
        margin: 0;
        font-family: var(--default-font-family);
        font-size: calc(100cqw / var(--columns) / 0.62);
        line-height: 1.24;
        color: var(--color-muted);
        user-select: none;
    }

    pre :global(.water) {
        opacity: 0.4;
    }

    pre :global(.land),
    pre :global(.pin) {
        color: var(--color-foreground);
    }

    pre :global(.pin) {
        font-weight: bold;
    }

    pre :global(.focus) {
        color: var(--color-surface);
        background: var(--color-foreground);
        font-weight: bold;
    }
</style>
