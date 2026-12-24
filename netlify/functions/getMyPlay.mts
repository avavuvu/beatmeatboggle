import type { Config } from "@netlify/functions"
import { and, asc, eq, inArray } from "drizzle-orm"
import { db } from "../../db"
import { playerWords } from "../../db/schema"
import { isValidDateKey } from "../../src/lib/dates"
import { dailyAverage } from "../../src/lib/server/plays"
import { readSession } from "../../src/lib/server/session"

const NO_STORE = { "cache-control": "no-store" }

export default async function getMyPlay(req: Request) {
    if (req.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405 })
    }

    const session = readSession(req)
    if (!session) {
        return new Response("Unauthorized", { status: 401, headers: NO_STORE })
    }

    const dateKey = new URL(req.url).searchParams.get("dateKey")
    if (!dateKey || !isValidDateKey(dateKey)) {
        return Response.json({ error: "Invalid dateKey" }, { status: 400, headers: NO_STORE })
    }

    const [play] = await db
        .select({ words: playerWords.words, hardMode: playerWords.hardMode })
        .from(playerWords)
        .where(
            and(
                eq(playerWords.playerId, session.playerId),
                eq(playerWords.dateKey, dateKey),
                inArray(playerWords.mode, ["daily", "archive"])
            )
        )
        .orderBy(asc(playerWords.createdAt), asc(playerWords.id))
        .limit(1)

    if (!play) {
        return Response.json({ play: null }, { headers: NO_STORE })
    }

    const { average, hardModeAverage } = await dailyAverage(
        dateKey,
        play.hardMode
    )

    return Response.json(
        { play, average, hardModeAverage },
        { headers: NO_STORE }
    )
}

export const config: Config = {
    path: "/api/my-play",
}
