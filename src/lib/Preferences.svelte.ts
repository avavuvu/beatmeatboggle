import { browser } from "$app/environment"

const STORAGE_KEY = "boggle_settings"

export type Setting = {
    heading: string
    optionOff: string
    optionOn: string
    description?: string
    value: boolean
    callback?: (value: boolean) => void
}

export type SettingKey = "fairFight" | "hardMode" | "extraTime" | "darkMode"

export type Difficulty = "standard" | "fairFight" | "hard"

class Preferences {
    settings: Record<SettingKey, Setting> = $state({
        hardMode: {
            heading: "Hard Mode",
            optionOff: "3+ letters",
            optionOn: "4+ letters",
            description:
                "In hard mode, only words of four or more letters can be played. Ava's three letter words will still count.",
            value: false,
        },
        fairFight: {
            heading: "Difficulty",
            optionOff: "Weighted against Ava",
            optionOn: "Fair fight",
            description:
                "By default, you are awarded points if you find a word that Ava doesn't find. This can be disabled to make unique word bonuses distributed fairly.",
            value: false,
        },
        extraTime: {
            heading: "Time",
            optionOff: "Standard",
            optionOn: "Extra two minutes",
            description: "Add an additional two minutes to the timer",
            value: false,
        },
        darkMode: {
            heading: "Colour",
            optionOff: "Light",
            optionOn: "Dark",
            value: false,
            callback: (value) => {
                document.body!.setAttribute(
                    "data-theme",
                    value ? "dark" : "light"
                )
            },
        },
    })

    get difficulty(): Difficulty {
        if (this.settings.hardMode.value) return "hard"
        if (this.settings.fairFight.value) return "fairFight"
        return "standard"
    }

    set difficulty(level: Difficulty) {
        this.settings.hardMode.value = level === "hard"
        this.settings.fairFight.value = level !== "standard"
    }

    constructor() {
        if (!browser) return

        const saved = localStorage.getItem(STORAGE_KEY)
        if (saved) {
            try {
                const parsed = JSON.parse(saved) as Record<string, unknown>
                for (const key of Object.keys(this.settings) as SettingKey[]) {
                    if (typeof parsed[key] === "boolean") {
                        this.settings[key].value = parsed[key] as boolean
                    }
                }
                if (this.settings.hardMode.value) {
                    this.settings.fairFight.value = true
                }
            } catch {}
        }

        $effect.root(() => {
            $effect(() => {
                if (
                    this.settings.hardMode.value &&
                    !this.settings.fairFight.value
                ) {
                    this.settings.fairFight.value = true
                }
                const persisted: Record<string, boolean> = {}
                for (const [key, setting] of Object.entries(
                    this.settings
                ) as Array<[SettingKey, Setting]>) {
                    persisted[key] = this.settings[key].value

                    if (setting.callback) {
                        setting.callback(setting.value)
                    }
                }
                localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted))
            })
        })
    }
}

const preferences = new Preferences()
export default preferences
