import type { AccountTier } from "./session"

export const AVA_PATREON_USER_ID = "19662370"

const TOKEN_URL = "https://www.patreon.com/api/oauth2/token"
const IDENTITY_URL = "https://www.patreon.com/api/oauth2/v2/identity"
const USER_AGENT = "BeatMeAtBoggle"

export type PatreonIdentity = {
    patreonUserId: string
    tier: AccountTier
    fullName: string | null
}

const requireEnv = (name: string) => {
    const value = process.env[name]
    if (!value) throw new Error(`${name} is not set`)
    return value
}

export const exchangeCode = async (code: string): Promise<string> => {
    const response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": USER_AGENT,
        },
        body: new URLSearchParams({
            code,
            grant_type: "authorization_code",
            redirect_uri: requireEnv("PUBLIC_PATREON_REDIRECT_URI"),
            client_id: requireEnv("PUBLIC_PATREON_CLIENT_ID"),
            client_secret: requireEnv("PATREON_CLIENT_SECRET"),
        }),
    })

    if (!response.ok) {
        throw new Error(`patreon token request failed: ${response.status} ${await response.text()}`)
    }

    const { access_token } = (await response.json()) as { access_token: string }
    return access_token
}

export const fetchIdentity = async (accessToken: string): Promise<PatreonIdentity> => {
    const campaignId = requireEnv("PUBLIC_PATREON_CAMPAIGN_ID")
    const params = new URLSearchParams({
        include: "memberships,memberships.campaign",
        "fields[member]": "patron_status,currently_entitled_amount_cents",
        "fields[user]": "full_name",
    })

    const response = await fetch(`${IDENTITY_URL}?${params}`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            "User-Agent": USER_AGENT,
        },
    })

    if (!response.ok) {
        throw new Error(`patreon identity request failed: ${response.status}`)
    }

    const { data, included } = await response.json()

    type MemberInclude = {
        type: string
        attributes?: {
            patron_status: string | null
            currently_entitled_amount_cents: number
        }
        relationships?: { campaign?: { data?: { id: string } } }
    }

    const member = (included ?? []).find(
        (m: MemberInclude) =>
            m.type === "member" &&
            m.relationships?.campaign?.data?.id === campaignId
    ) as MemberInclude | undefined

    const isPaid =
        member?.attributes?.patron_status === "active_patron" &&
        (member.attributes.currently_entitled_amount_cents ?? 0) > 0

    return {
        patreonUserId: data.id,
        tier: isPaid || data.id === AVA_PATREON_USER_ID ? "paid" : "free",
        fullName: data.attributes?.full_name ?? null,
    }
}

type CampaignMember = {
    attributes: {
        full_name: string
        patron_status: string | null
        currently_entitled_amount_cents: number
    }
    relationships?: {
        user?: { data?: { id: string } }
    }
}

type MemberPage = {
    data: CampaignMember[]
    meta: { pagination: { cursors?: { next: string | null } } }
}

const fetchAllCampaignMembers = async (includeUser: boolean): Promise<CampaignMember[]> => {
    const campaignId = requireEnv("PUBLIC_PATREON_CAMPAIGN_ID")
    const creatorToken = requireEnv("PATREON_CREATOR_TOKEN")
    const members: CampaignMember[] = []
    let cursor: string | null = null

    do {
        const params = new URLSearchParams({
            "fields[member]": "full_name,patron_status,currently_entitled_amount_cents",
            "page[size]": "100",
        })

        if (includeUser) params.set("include", "user")
        if (cursor) params.set("page[cursor]", cursor)

        const response = await fetch(
            `https://www.patreon.com/api/oauth2/v2/campaigns/${campaignId}/members?${params}`,
            {
                headers: {
                    Authorization: `Bearer ${creatorToken}`,
                    "User-Agent": USER_AGENT,
                },
            }
        )

        if (!response.ok) {
            throw new Error(`patreon members request failed: ${response.status}`)
        }

        const { data, meta }: MemberPage = await response.json()
        members.push(...data)
        cursor = meta.pagination.cursors?.next ?? null
    } while (cursor)

    return members
}

export const fetchMembers = async (): Promise<Record<number, string[]>> => {
    const all = await fetchAllCampaignMembers(false)
    const active: Array<{ name: string; cents: number }> = []

    for (const { attributes } of all) {
        if (attributes.patron_status === "active_patron") {
            active.push({
                name: attributes.full_name,
                cents: attributes.currently_entitled_amount_cents,
            })
        }
    }

    const byTier: Record<number, string[]> = {}

    for (const { name, cents } of [...active].sort((a, b) => a.name.localeCompare(b.name))) {
        ;(byTier[cents] ??= []).push(name)
    }

    return byTier
}

export const fetchPaidPatreonUserIds = async (): Promise<string[]> => {
    const all = await fetchAllCampaignMembers(true)
    const paid = new Set<string>([AVA_PATREON_USER_ID])

    for (const { attributes, relationships } of all) {
        const userId = relationships?.user?.data?.id
        if (
            userId &&
            attributes.patron_status === "active_patron" &&
            (attributes.currently_entitled_amount_cents ?? 0) > 0
        ) {
            paid.add(userId)
        }
    }

    return [...paid]
}
