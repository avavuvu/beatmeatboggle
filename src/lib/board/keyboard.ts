import type { TraceAction } from "./trace"

export type InputAction = TraceAction | { type: "submit" }

export const getKeyAction = (event: KeyboardEvent): InputAction | null => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
        return null
    }

    if (event.key === "Backspace") {
        return { type: "backspace" }
    }
    if (event.key === "Enter") {
        return { type: "submit" }
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
        return { type: "letter", letter: event.key.toLowerCase() }
    }

    return null
}
