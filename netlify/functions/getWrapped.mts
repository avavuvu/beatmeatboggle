import type { Config } from "@netlify/functions"
import { ensureWrapped } from "../../src/lib/server/wrapped/onDemand"
import { wrappedCacheTag } from "../../src/lib/server/wrapped/cache"

const ID = /^[0-9a-f]{12}$/

const FOUND_CACHE = "public, durable, s-maxage=3600, stale-while-revalidate=86400"
const MISSING_CACHE = "public, s-maxage=300"

export default async function getWrapped(req: Request) {
    if (req.method !== "GET") {
        return new Response("Method Not Allowed", { status: 405 })
    }

    const subject = new URL(req.url).searchParams.get("subject")

    if (!subject || !ID.test(subject)) {
        return Response.json({ error: "Invalid subject" }, { status: 400 })
    }

    const data = await ensureWrapped(subject)

    return Response.json(data ?? { error: "Not found" }, {
        status: data ? 200 : 404,
        headers: {
            "netlify-cdn-cache-control": data ? FOUND_CACHE : MISSING_CACHE,
            "netlify-vary": "query=subject",
            "netlify-cache-tag": wrappedCacheTag(subject),
        },
    })
}

export const config: Config = {
    path: "/api/wrapped",
}
