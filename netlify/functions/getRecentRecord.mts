import type { Config } from "@netlify/functions"
import { recentRecord } from "../../src/lib/server/plays"

const ID = /^[0-9a-f]{12}$/

export default async function getRecentRecord(req: Request) {
    if (req.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405 })
    }

    const playerId = new URL(req.url).searchParams.get("playerId")

    if (!playerId || !ID.test(playerId)) {
        return Response.json({ error: "Invalid playerId" }, { status: 400 })
    }

    return Response.json(await recentRecord(playerId), {
        headers: { "cache-control": "no-store" },
    })
}

export const config: Config = {
    path: "/api/recent-record",
}
