import type { ResolvedAccount } from "$lib/server/accounts"
import type { AccountTier } from "$lib/server/session"

declare global {
    namespace App {
        interface Error {
            code?: string
            id?: string
        }

        interface Locals {
            account: ResolvedAccount | null
            pendingTier: AccountTier | null
        }
    }
}

export {}
