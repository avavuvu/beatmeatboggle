import { describe, expect, it } from "vitest"
import { getPatreonPrice } from "./patreonPrice"

describe("getPatreonPrice", () => {
    it("maps Australia, UK, Eurozone, and US country codes to regional prices", () => {
        expect(getPatreonPrice("AU")).toBe("$5")
        expect(getPatreonPrice("GB")).toBe("£2.50")
        expect(getPatreonPrice("DE")).toBe("€3")
        expect(getPatreonPrice("FR")).toBe("€3")
        expect(getPatreonPrice("US")).toBe("$3")
    })

    it("falls back to USD for other regions or missing country", () => {
        expect(getPatreonPrice("SG")).toBe("$3 USD")
        expect(getPatreonPrice(null)).toBe("$3 USD")
        expect(getPatreonPrice(undefined)).toBe("$3 USD")
    })
})
