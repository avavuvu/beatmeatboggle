import { getTileAtPoint, type Grid } from "./grid"

const MINIMUM_MOVE_PIXELS = 3

export type PointerInput = {
    pressPointer: (event: PointerEvent, bounds: DOMRect) => boolean
    movePointer: (event: PointerEvent, bounds: DOMRect) => void
    releasePointer: (event: PointerEvent) => void
}

type Point = { x: number, y: number }

const getPoint = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY })

const getDistance = (from: Point, to: Point) => Math.hypot(to.x - from.x, to.y - from.y)

const projectToGrid = (grid: Grid, point: Point, bounds: DOMRect): Point => ({
    x: ((point.x - bounds.left) / bounds.width) * grid.size,
    y: ((point.y - bounds.top) / bounds.height) * grid.size,
})

export const createPointerInput = ({
    getGrid,
    isEnabled,
    ontile,
    onslideend,
}: {
    getGrid: () => Grid
    isEnabled: () => boolean
    ontile: (index: number) => void
    onslideend: () => void
}): PointerInput => {
    let isSliding = false
    let hasMoved = false
    let lastIndex = -1
    let start: Point = { x: 0, y: 0 }
    let last: Point = { x: 0, y: 0 }

    const getTileUnder = (point: Point, bounds: DOMRect) => {
        const grid = getGrid()
        const { x, y } = projectToGrid(grid, point, bounds)
        return getTileAtPoint(grid, x, y)
    }

    return {
        pressPointer: (event, bounds) => {
            if (!isEnabled()) {
                return false
            }
            if (event.button !== 0 && event.pointerType === "mouse") {
                return false
            }
            event.preventDefault()

            isSliding = true
            hasMoved = false
            lastIndex = -1
            start = getPoint(event)
            last = start

            const index = getTileUnder(start, bounds)
            if (index !== -1) {
                lastIndex = index
                ontile(index)
            }

            return true
        },

        movePointer: (event, bounds) => {
            if (!isEnabled() || !isSliding) {
                return
            }
            event.preventDefault()

            const point = getPoint(event)
            if (getDistance(start, point) > MINIMUM_MOVE_PIXELS) {
                hasMoved = true
            }
            if (getDistance(last, point) < MINIMUM_MOVE_PIXELS) {
                return
            }

            const index = getTileUnder(point, bounds)
            if (index !== -1 && index !== lastIndex) {
                lastIndex = index
                last = point
                ontile(index)
            }
        },

        releasePointer: (event) => {
            if (!isSliding) {
                return
            }
            event.preventDefault()

            isSliding = false
            lastIndex = -1

            if (hasMoved && isEnabled()) {
                onslideend()
            }
        },
    }
}
