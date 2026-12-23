export { getSquareNeighbours as getAdjacentPositions } from "./board/grid"

export type PlayerState = "ava" | "player" | "practice"

export const RESULT_KEY_PREFIX = "result_"
export const SCORE_KEY_PREFIX = "scores_"
export const GAME_KEY_PREFIX = "boggle_"
export const PLAYER_ID_KEY = "playerId"

export const toISODateKey = (date: Date): string =>
    `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`

export const dateFromKey = (dateKey: string): Date =>
    new Date(`${dateKey}T00:00:00Z`)

export const description =
    "Every day, I play a game of Boggle. The next day, you try and beat my score. A free daily game of Boggle."
export const title = "Beat Me at Boggle"

export const siteUrl = "https://beatmeatboggle.com"

export const contactEmail = "hello@avavu.au"

export const HARD_MODE_OFFER = {
    window: 7,
    minAttempts: 5,
    minWinRate: 0.55,
} as const

export type RecentRecord = { wins: number; attempts: number }
