import type { WordHint } from "./puzzle"
import { EMPTY_PROGRESS, type Progress } from "./puzzleGame"

const getStorageKey = (puzzleId: string) => `puzzle_${puzzleId}`

const isStringArray = (value: unknown): value is Array<string> =>
    Array.isArray(value) && value.every((item) => typeof item === "string")

const parseHints = (value: unknown): Record<string, WordHint> => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return {}
    }

    const parsed: Record<string, WordHint> = {}
    for (const [word, raw] of Object.entries(value as Record<string, unknown>)) {
        if (typeof raw !== "object" || raw === null) {
            continue
        }
        const { letters, hasClue } = raw as Record<string, unknown>
        parsed[word] = {
            letters: typeof letters === "number" && Number.isFinite(letters) ? letters : 0,
            hasClue: hasClue === true,
        }
    }
    return parsed
}

export const parseProgress = (text: string | null): Progress | null => {
    if (!text) {
        return null
    }

    try {
        const value: unknown = JSON.parse(text)
        if (typeof value !== "object" || value === null) {
            return null
        }

        const { foundTargets, foundBonus, foundDirty, hints } = value as Record<string, unknown>

        return {
            foundTargets: isStringArray(foundTargets) ? foundTargets : EMPTY_PROGRESS.foundTargets,
            foundBonus: isStringArray(foundBonus) ? foundBonus : EMPTY_PROGRESS.foundBonus,
            foundDirty: isStringArray(foundDirty) ? foundDirty : EMPTY_PROGRESS.foundDirty,
            hints: parseHints(hints),
        }
    } catch {
        return null
    }
}

export const loadProgress = (puzzleId: string) =>
    parseProgress(localStorage.getItem(getStorageKey(puzzleId)))

export const saveProgress = (
    puzzleId: string,
    { foundTargets, foundBonus, foundDirty, hints }: Progress
) => {
    localStorage.setItem(
        getStorageKey(puzzleId),
        JSON.stringify({ foundTargets, foundBonus, foundDirty, hints })
    )
}

export const clearProgress = (puzzleId: string) => {
    localStorage.removeItem(getStorageKey(puzzleId))
}
