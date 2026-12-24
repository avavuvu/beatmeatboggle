export const SYNCED_SETTINGS = ["hardMode", "fairFight", "extraTime"] as const

export type SyncedSettingKey = (typeof SYNCED_SETTINGS)[number]

export type AccountSettings = Record<SyncedSettingKey, boolean>

export const parseAccountSettings = (value: unknown): AccountSettings | null => {
    if (typeof value !== "object" || value === null) return null
    const record = value as Record<string, unknown>
    const settings = {} as AccountSettings
    for (const key of SYNCED_SETTINGS) {
        if (typeof record[key] !== "boolean") return null
        settings[key] = record[key]
    }
    if (settings.hardMode) settings.fairFight = true
    return settings
}
