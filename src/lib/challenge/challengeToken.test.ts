import { describe, expect, it } from "vitest"
import { decodeChallenge, encodeChallenge } from "./challengeToken"

describe("challenge tokens", () => {
    it("keeps decoding links that were already sent", () => {
        expect(decodeChallenge("AWChssPU5fZBdmE")).toEqual({
            date: "2026-12-19",
            playerId: "a1b2c3d4e5f6",
            name: "Ava",
        })
        expect(decodeChallenge("AEEAEqs0zVZab8OrIPCfjrI")).toEqual({
            date: "2026-03-07",
            playerId: "0012ab34cd56",
            name: "Zoë 🎲",
        })
    })

    it("encodes the same links it always has", () => {
        expect(encodeChallenge({ date: "2026-12-19", playerId: "a1b2c3d4e5f6", name: "Ava" })).toBe("AWChssPU5fZBdmE")
    })

    it("rejects tokens too short to hold a date and player", () => {
        expect(decodeChallenge("AWChss")).toBeNull()
        expect(decodeChallenge("!!!")).toBeNull()
    })
})
