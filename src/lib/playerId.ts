export const PLAYER_ID_PATTERN = /^[0-9a-f]{12}$/

export const isValidPlayerId = (value: unknown): value is string =>
    typeof value === "string" && PLAYER_ID_PATTERN.test(value)

export const generatePlayerId = (): string => {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
}
