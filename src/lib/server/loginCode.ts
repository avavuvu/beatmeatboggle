import { createHmac, timingSafeEqual } from "node:crypto"

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CODE_SHAPE = /^\d{6}$/

export const normaliseEmail = (value: unknown): string | null => {
    if (typeof value !== "string") return null
    const cleaned = value.trim().toLowerCase()
    if (!cleaned || cleaned.length > 254 || !EMAIL_SHAPE.test(cleaned)) return null
    return cleaned
}

export const isValidLoginCode = (value: unknown): value is string =>
    typeof value === "string" && CODE_SHAPE.test(value.trim())

export const hashLoginCode = (email: string, code: string, secret?: string): string => {
    const resolved = secret ?? process.env.SESSION_SECRET
    if (!resolved) throw new Error("SESSION_SECRET is not set")
    return createHmac("sha256", resolved).update(`${email}:${code}`).digest("hex")
}

export const verifyLoginCodeHash = (
    email: string,
    code: string,
    expectedHash: string,
    secret?: string
): boolean => {
    const actual = hashLoginCode(email, code, secret)
    if (actual.length !== expectedHash.length) return false
    return timingSafeEqual(Buffer.from(actual), Buffer.from(expectedHash))
}
