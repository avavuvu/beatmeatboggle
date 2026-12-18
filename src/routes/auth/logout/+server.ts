import { redirect, type RequestEvent } from "@sveltejs/kit"
import { clearPatreonPending, clearSessionCookie } from "$lib/server/session"

export const POST = ({ cookies, request }: RequestEvent) => {
    clearSessionCookie(cookies)
    clearPatreonPending(cookies)

    if (request.headers.get("accept")?.includes("text/html")) {
        redirect(303, "/")
    }

    return new Response(null, { status: 204 })
}
