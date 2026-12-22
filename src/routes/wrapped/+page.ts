import { getStoredAccount, hasSignedInCookie, hydrateAccount } from "$lib/account"
import { getPlayerId } from "$lib/session"
import type { PageLoad } from "./$types"

export const ssr = false

export const load: PageLoad = async ({ url }) => {
    if (hasSignedInCookie() && !getStoredAccount()) {
        await hydrateAccount()
    }
    const own = getPlayerId()
    const subject = url.searchParams.get("player") ?? own
    return {
        subject,
        own: subject !== null && subject === own,
        signedIn: getStoredAccount() !== null || hasSignedInCookie(),
    }
}
