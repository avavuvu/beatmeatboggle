import { browser } from "$app/environment"

const COUNTRY_KEY = "country"

const EUROZONE = new Set([
    "AT",
    "BE",
    "CY",
    "DE",
    "EE",
    "ES",
    "FI",
    "FR",
    "GR",
    "HR",
    "IE",
    "IT",
    "LT",
    "LU",
    "LV",
    "MT",
    "NL",
    "PT",
    "SI",
    "SK",
])

export const getSavedCountry = (): string | null =>
    browser ? localStorage.getItem(COUNTRY_KEY) : null

export const saveCountry = (country: string | null | undefined) => {
    if (!browser || !country) return
    localStorage.setItem(COUNTRY_KEY, country.toUpperCase())
}

export const getPatreonPrice = (country: string | null | undefined): string => {
    const code = country?.toUpperCase()
    if (code === "AU") return "$5"
    if (code === "GB") return "£2.50"
    if (code === "US") return "$3"
    if (code && EUROZONE.has(code)) return "€3"
    return "$3 USD"
}
