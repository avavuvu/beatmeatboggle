import type { TraceAction } from "./trace"

export type InputAction = TraceAction | { type: "submit" }

export type KeyAction = InputAction | { type: "rotate", turns: number }

export const getKeyAction = (event: KeyboardEvent): KeyAction | null => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
        return null
    }

    if (event.key === "Backspace") {
        return { type: "backspace" }
    }
    if (event.key === "Enter") {
        return { type: "submit" }
    }
    if (event.key === "Tab") {
        return { type: "rotate", turns: event.shiftKey ? -1 : 1 }
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
        return { type: "letter", letter: event.key.toLowerCase() }
    }

    return null
}
