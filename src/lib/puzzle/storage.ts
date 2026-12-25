import { EMPTY_PROGRESS, type Progress } from "./puzzleGame"

const getStorageKey = (puzzleId: string) => `puzzle_${puzzleId}`

const isStringArray = (value: unknown): value is Array<string> =>
    Array.isArray(value) && value.every((item) => typeof item === "string")

export const parseProgress = (text: string | null): Progress | null => {
    if (!text) {
        return null
    }

    try {
        const value: unknown = JSON.parse(text)
        if (typeof value !== "object" || value === null) {
            return null
        }

        const { foundTargets, foundBonus, foundDirty } = value as Record<string, unknown>

        return {
            foundTargets: isStringArray(foundTargets) ? foundTargets : EMPTY_PROGRESS.foundTargets,
            foundBonus: isStringArray(foundBonus) ? foundBonus : EMPTY_PROGRESS.foundBonus,
            foundDirty: isStringArray(foundDirty) ? foundDirty : EMPTY_PROGRESS.foundDirty,
        }
    } catch {
        return null
    }
}

export const loadProgress = (puzzleId: string) =>
    parseProgress(localStorage.getItem(getStorageKey(puzzleId)))

export const saveProgress = (puzzleId: string, { foundTargets, foundBonus, foundDirty }: Progress) => {
    localStorage.setItem(
        getStorageKey(puzzleId),
        JSON.stringify({ foundTargets, foundBonus, foundDirty })
    )
}

export const clearProgress = (puzzleId: string) => {
    localStorage.removeItem(getStorageKey(puzzleId))
}
