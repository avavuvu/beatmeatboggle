import type { Config } from "@netlify/functions"
import { and, eq, isNull, sql } from "drizzle-orm"
import { db } from "../../db"
import { wrapped } from "../../db/schema"
import { WRAPPED_YEAR } from "../../src/lib/wrapped/types"

const ID = /^[0-9a-f]{12}$/

const NO_STORE = { "cache-control": "no-store" }

const ownRow = (playerId: string) =>
    and(eq(wrapped.year, WRAPPED_YEAR), eq(wrapped.subject, playerId))

export default async function wrappedViewed(req: Request) {
    if (req.method === "GET") {
        const playerId = new URL(req.url).searchParams.get("playerId")
        if (!playerId || !ID.test(playerId)) {
            return Response.json({ error: "Invalid playerId" }, { status: 400 })
        }

        const [row] = await db
            .select({
                viewed: sql<boolean>`${wrapped.viewedAt} is not null`,
                games: sql<number>`(${wrapped.data}->>'games')::int`,
            })
            .from(wrapped)
            .where(ownRow(playerId))

        if (!row) {
            return Response.json({ error: "Not found" }, { status: 404, headers: NO_STORE })
        }

        return Response.json({ viewed: row.viewed, games: row.games }, { headers: NO_STORE })
    }

    if (req.method === "POST") {
        let body: Record<string, unknown>
        try {
            body = await req.json()
        } catch {
            return new Response("Bad Request", { status: 400 })
        }

        if (typeof body.playerId !== "string" || !ID.test(body.playerId)) {
            return Response.json({ error: "Invalid playerId" }, { status: 400 })
        }

        await db
            .update(wrapped)
            .set({ viewedAt: new Date() })
            .where(and(ownRow(body.playerId), isNull(wrapped.viewedAt)))

        return new Response(null, { status: 204, headers: NO_STORE })
    }

    return new Response("Method Not Allowed", { status: 405 })
}

export const config: Config = {
    path: "/api/wrapped-viewed",
}
