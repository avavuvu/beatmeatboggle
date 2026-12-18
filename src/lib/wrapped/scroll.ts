import type { Attachment } from "svelte/attachments"

type Range = { start: number; screens: number }

const elements = new Map<HTMLElement, Range>()
const callbacks = new Set<() => void>()
let frame = 0

export const isReducedMotion = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches

export const scrollProgress = (node: Element, start = 1, screens = 0.75) => {
    if (isReducedMotion()) return 1
    const { top } = node.getBoundingClientRect()
    return Math.min(1, Math.max(0, (innerHeight * start - top) / (innerHeight * screens)))
}

export const stickyProgress = (
    track: HTMLElement,
    sticky: HTMLElement | null = track.firstElementChild as HTMLElement | null
) => {
    if (isReducedMotion()) return 1
    const distance = track.offsetHeight - (sticky?.offsetHeight ?? innerHeight)
    if (distance <= 0) return 1
    return Math.min(1, Math.max(0, -track.getBoundingClientRect().top / distance))
}

const update = () => {
    frame = 0

    for (const [node, { start, screens }] of elements) {
        node.style.setProperty("--p", scrollProgress(node, start, screens).toFixed(4))
    }

    for (const callback of callbacks) callback()
}

export const scheduleScrollUpdate = () => {
    if (!frame) frame = requestAnimationFrame(update)
}

const track = (add: () => void, remove: () => void) => {
    if (elements.size + callbacks.size === 0) {
        addEventListener("scroll", scheduleScrollUpdate, { passive: true })
        addEventListener("resize", scheduleScrollUpdate)
    }

    add()
    scheduleScrollUpdate()

    return () => {
        remove()
        if (elements.size + callbacks.size === 0) {
            removeEventListener("scroll", scheduleScrollUpdate)
            removeEventListener("resize", scheduleScrollUpdate)
        }
    }
}

export const scrubOver =
    (screens: number, start = 1): Attachment<HTMLElement | SVGElement> =>
    (node) =>
        track(
            () => elements.set(node as HTMLElement, { start, screens }),
            () => elements.delete(node as HTMLElement)
        )

export const scrub = scrubOver(0.75)

export const onScroll = (callback: () => void) =>
    track(
        () => callbacks.add(callback),
        () => callbacks.delete(callback)
    )

export const localHours = (hourHistogramUtc: number[]) => {
    const offset = Math.round(-new Date().getTimezoneOffset() / 60)
    return hourHistogramUtc.map(
        (_, hour) => hourHistogramUtc[(((hour - offset) % 24) + 24) % 24]
    )
}

export type PlayerProfile = { label: string; description: string }

const PROFILES: Array<PlayerProfile & { from: number; to: number }> = [
    {
        label: "An Early bird",
        description: "You played the most during the morning",
        from: 5,
        to: 10,
    },
    {
        label: "A Work bludger",
        description:
            "You played the most during the workday, meaning you may or may not have been dodging your responsibilities",
        from: 9,
        to: 17,
    },
    {
        label: "An Afternoon enjoyer",
        description: "You played the most during peaceful afternoons",
        from: 16,
        to: 20,
    },
    {
        label: "A phone-before-bed-er",
        description:
            "You played during the evening, a cheeky game of Boggle before bed, mayhaps?",
        from: 20,
        to: 24,
    },
    {
        label: "A Night owl",
        description: "You played the most after midnight, making you a true night owl.",
        from: 0,
        to: 5,
    },
]

export const playerProfile = (hours: number[]): PlayerProfile | null => {
    let best: (PlayerProfile & { games: number }) | null = null
    for (const { label, description, from, to } of PROFILES) {
        let games = 0
        for (let hour = from; hour < to; hour++) games += hours[hour] ?? 0
        if (games > (best?.games ?? 0)) best = { label, description, games }
    }
    return best ? { label: best.label, description: best.description } : null
}
