export type Letter = string | null

export type Grid = {
    readonly size: number
    readonly letters: ReadonlyArray<Letter>
}

const PROXIMITY_THRESHOLD = 0.38

export const isGap = (grid: Grid, index: number) => grid.letters[index] === null

export const getSquareNeighbours = (index: number, size: number) => {
    const x = index % size

    const candidates = [index + size, index - size]

    if (x !== 0) {
        candidates.push(index - 1, index - size - 1, index + size - 1)
    }
    if (x + 1 < size) {
        candidates.push(index + 1, index - size + 1, index + size + 1)
    }

    return candidates.filter((candidate) => candidate >= 0 && candidate < size * size)
}

export const getNeighbours = (grid: Grid, index: number) =>
    getSquareNeighbours(index, grid.size).filter((candidate) => !isGap(grid, candidate))

export const getCell = (index: number, size: number) => ({
    x: index % size,
    y: Math.floor(index / size),
})

const getQuarterTurns = (turns: number) => ((turns % 4) + 4) % 4

export const rotateIndex = (index: number, size: number, turns: number) => {
    let { x, y } = getCell(index, size)

    for (let turn = 0; turn < getQuarterTurns(turns); turn++) {
        const rotatedX = size - 1 - y
        y = x
        x = rotatedX
    }

    return y * size + x
}

export const rotateGrid = (grid: Grid, turns: number): Grid => {
    const letters = Array<Letter>(grid.letters.length).fill(null)

    for (const [index, letter] of grid.letters.entries()) {
        letters[rotateIndex(index, grid.size, turns)] = letter
    }

    return { size: grid.size, letters }
}

const isOnGrid = (grid: Grid, index: number) =>
    Number.isInteger(index) && index >= 0 && index < grid.size * grid.size

export const areAdjacent = (grid: Grid, from: number, to: number) => {
    if (from === to || !isOnGrid(grid, from) || !isOnGrid(grid, to) || isGap(grid, to)) {
        return false
    }

    const start = getCell(from, grid.size)
    const end = getCell(to, grid.size)
    const distanceX = Math.abs(start.x - end.x)
    const distanceY = Math.abs(start.y - end.y)

    return distanceX <= 1 && distanceY <= 1
}

export const getTileIndices = (grid: Grid) =>
    Array.from(grid.letters.keys()).filter((index) => !isGap(grid, index))

export const splitIntoTiles = (word: string) => Array.from(word.replaceAll("qu", "q"))

export const getTileText = (letter: string) => (letter === "q" ? "qu" : letter)

export const getPathLetters = (grid: Grid, path: ReadonlyArray<number>) =>
    path.map((index) => grid.letters[index] ?? "")

export const getPathWord = (grid: Grid, path: ReadonlyArray<number>) =>
    getPathLetters(grid, path).map(getTileText).join("")

export const findTilePath = (
    grid: Grid,
    tiles: ReadonlyArray<string>
): Array<number> | null => {
    if (tiles.length === 0) {
        return []
    }

    const path: Array<number> = []
    const allTiles = getTileIndices(grid)

    const extend = (step: number): boolean => {
        if (step === tiles.length) {
            return true
        }

        const candidates = step === 0 ? allTiles : getNeighbours(grid, path[step - 1])

        for (const candidate of candidates) {
            if (path.includes(candidate)) {
                continue
            }
            if (grid.letters[candidate] !== tiles[step]) {
                continue
            }

            path.push(candidate)
            if (extend(step + 1)) {
                return true
            }
            path.pop()
        }

        return false
    }

    return extend(0) ? path : null
}

export const findPath = (grid: Grid, word: string): Array<number> | null =>
    findTilePath(grid, splitIntoTiles(word))

export const getUsedTiles = (grid: Grid, words: ReadonlyArray<string>) => {
    const used = new Set<number>()

    const walk = (tiles: ReadonlyArray<string>, path: ReadonlyArray<number>) => {
        if (path.length === tiles.length) {
            for (const index of path) {
                used.add(index)
            }
            return
        }

        for (const next of getNeighbours(grid, path[path.length - 1])) {
            if (grid.letters[next] === tiles[path.length] && !path.includes(next)) {
                walk(tiles, [...path, next])
            }
        }
    }

    for (const word of words) {
        const tiles = splitIntoTiles(word)
        for (const [index, letter] of grid.letters.entries()) {
            if (letter === tiles[0]) {
                walk(tiles, [index])
            }
        }
    }

    return used
}

export const getTileAtPoint = (grid: Grid, x: number, y: number): number => {
    const column = Math.floor(x)
    const row = Math.floor(y)

    if (column < 0 || column >= grid.size || row < 0 || row >= grid.size) {
        return -1
    }

    const index = row * grid.size + column
    if (isGap(grid, index)) {
        return -1
    }

    const distance = Math.hypot(x - (column + 0.5), y - (row + 0.5))
    return distance < PROXIMITY_THRESHOLD ? index : -1
}
