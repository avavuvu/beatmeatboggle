import { browser } from "$app/environment"
import { PUBLIC_WRAPPED_LIVE } from "$env/static/public"

export const WRAPPED_LIVE = PUBLIC_WRAPPED_LIVE === "true"

const PREVIEW_KEY = "wrappedPreview"

export const wrappedVisible = (): boolean =>
    WRAPPED_LIVE || (browser && localStorage.getItem(PREVIEW_KEY) === "1")

export const setWrappedPreview = (enabled: boolean) => {
    if (!browser) return
    if (enabled) localStorage.setItem(PREVIEW_KEY, "1")
    else localStorage.removeItem(PREVIEW_KEY)
}
