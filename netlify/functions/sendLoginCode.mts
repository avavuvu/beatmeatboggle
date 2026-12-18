import { randomInt } from "node:crypto"
import type { Config } from "@netlify/functions"
import { eq, lt } from "drizzle-orm"
import { db } from "../../db"
import { loginCodes } from "../../db/schema"
import { hashLoginCode, normaliseEmail } from "../../src/lib/server/accounts"
import { sendLoginCodeEmail } from "../../src/lib/server/email"

const COOLDOWN_MS = 60 * 1000
const EXPIRY_MS = 10 * 60 * 1000

export default async function sendLoginCode(req: Request) {
    if (req.method !== "POST") {
        return new Response("Method Not Allowed", { status: 405 })
    }

    let body: Record<string, unknown>
    try {
        body = await req.json()
    } catch {
        return new Response("Bad Request", { status: 400 })
    }

    const email = normaliseEmail(body.email)
    if (!email) {
        return new Response("Bad Request", { status: 400 })
    }

    const now = new Date()
    await db.delete(loginCodes).where(lt(loginCodes.expiresAt, now))

    const [existing] = await db
        .select({ createdAt: loginCodes.createdAt })
        .from(loginCodes)
        .where(eq(loginCodes.email, email))

    if (existing && now.getTime() - existing.createdAt.getTime() < COOLDOWN_MS) {
        return new Response(null, { status: 204 })
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
    const codeHash = hashLoginCode(email, code)
    const expiresAt = new Date(now.getTime() + EXPIRY_MS)

    await db
        .insert(loginCodes)
        .values({
            email,
            codeHash,
            attempts: 0,
            expiresAt,
            createdAt: now,
        })
        .onConflictDoUpdate({
            target: loginCodes.email,
            set: {
                codeHash,
                attempts: 0,
                expiresAt,
                createdAt: now,
            },
        })

    try {
        await sendLoginCodeEmail(email, code)
    } catch (error) {
        console.error("sendLoginCodeEmail failed", error)
        return new Response("Could not send login code", { status: 500 })
    }

    return new Response(null, { status: 204 })
}

export const config: Config = {
    path: "/api/auth/code",
    rateLimit: {
        windowLimit: 5,
        windowSize: 60,
        aggregateBy: ["ip", "domain"],
    },
}
