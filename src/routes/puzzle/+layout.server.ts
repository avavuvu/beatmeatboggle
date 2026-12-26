import type { LayoutServerLoad } from "./$types"

export const load: LayoutServerLoad = async ({ locals }) => {
    const account = locals.account
    const tier = account?.tier ?? locals.pendingTier
    const fullName = account?.name ?? null

    return {
        tier,
        fullName,
    }
}
