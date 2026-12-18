import type { RequestEvent } from "@sveltejs/kit"

export const load = async ({ locals, url }: RequestEvent) => {
    const error = url.searchParams.get("error")
    const account = locals.account
    const tier = account?.tier ?? locals.pendingTier
    const fullName = account?.name ?? null
    const thumbUrl = null

    return {
        account,
        tier,
        fullName,
        thumbUrl,
        error,
    }
}
