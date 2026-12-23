import type { Config, Context } from "@netlify/functions"
import { db } from "../../db"
import { accounts, playerWords } from "../../db/schema"
import { and, desc, eq } from "drizzle-orm"
import { decodeChallenge } from "../../src/lib/challenge/challengeToken"
import { getOrCreateBoard } from "../../src/lib/server/board"
import { getGameDateKey } from "../../src/lib/server/gameDate"

export default async function getChallenge(req: Request, context: Context) {
    if (req.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405 })
    }

    const url = new URL(req.url)
    const token = url.searchParams.get("token")

    if (!token) {
        return Response.json({ error: "Missing token" }, { status: 400 })
    }

    const decoded = decodeChallenge(token)

    if (!decoded) {
        return Response.json({ error: "Invalid challenge token" }, { status: 400 })
    }

    const { date: dateKey, playerId, name } = decoded

    if (dateKey > getGameDateKey()) {
        return Response.json({ error: "Board not available yet" }, { status: 404 })
    }

    const [[challenger], [challengerAccount]] = await Promise.all([
        db
            .select({ words: playerWords.words })
            .from(playerWords)
            .where(
                and(
                    eq(playerWords.dateKey, dateKey),
                    eq(playerWords.playerId, playerId)
                )
            )
            .orderBy(desc(playerWords.createdAt))
            .limit(1),
        db
            .select({ name: accounts.name })
            .from(accounts)
            .where(eq(accounts.playerId, playerId))
            .limit(1),
    ])

    if (!challenger) {
        return Response.json({ error: "Challenge not found" }, { status: 404 })
    }

    const { size, letters, time, totalWords, seedWord, ladder } = await getOrCreateBoard(dateKey)

    return Response.json(
        {
            success: true,
            date: dateKey,
            board: { size, letters, time, totalWords, seedWord, ladder: ladder ?? [] },
            opponentWords: challenger.words,
            opponentName: challengerAccount?.name || name || "Your friend",
            challengedBy: playerId,
        },
        { status: 200 }
    )
}

export const config: Config = {
    path: "/api/challenge",
}
