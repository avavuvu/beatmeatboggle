import { getStoredAccount, hasSignedInCookie, hydrateAccount } from "$lib/account"
import { getPlayerId } from "$lib/session"
import { setWrappedPreview } from "$lib/wrappedRelease"
import type { PageLoad } from "./$types"

export const ssr = false

export const load: PageLoad = async ({ url }) => {
    const preview = url.searchParams.get("preview")
    if (preview !== null) setWrappedPreview(preview !== "off")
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
