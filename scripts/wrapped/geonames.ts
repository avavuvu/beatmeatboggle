import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { SCRIPTS_DIR } from "../lib/paths"

const COUNTRY_ALIASES: Record<string, string> = { Türkiye: "Turkey", Palestine: "Palestinian Territory" }

export type Coordinates = [lat: number, long: number]

const round2 = (value: number) => Math.round(value * 100) / 100

const normalise = (name: string) =>
    name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/^the /, "")
        .trim()

export const loadGeocoder = () => {
    const folder = resolve(SCRIPTS_DIR, "wrapped/sources")
    const citiesFile = resolve(folder, "cities1000.txt")
    const countriesFile = resolve(folder, "countryInfo.txt")
    if (!existsSync(citiesFile) || !existsSync(countriesFile))
        throw new Error(`GeoNames data missing in ${folder}, see scripts/wrapped/geonames.ts`)

    const codes = new Map<string, string>()
    for (const line of readFileSync(countriesFile, "utf8").split("\n")) {
        if (!line || line.startsWith("#")) continue
        const columns = line.split("\t")
        codes.set(normalise(columns[4]), columns[0])
    }

    const best = new Map<string, { population: number; at: Coordinates; timezone: string | null }>()
    const add = (
        name: string,
        code: string,
        population: number,
        at: Coordinates,
        timezone: string | null
    ) => {
        const key = `${normalise(name)}|${code}`
        const current = best.get(key)
        if (!current || population > current.population)
            best.set(key, { population, at, timezone })
    }

    for (const line of readFileSync(citiesFile, "utf8").split("\n")) {
        if (!line) continue
        const columns = line.split("\t")
        const at: Coordinates = [round2(Number(columns[4])), round2(Number(columns[5]))]
        const code = columns[8]
        const population = Number(columns[14])
        const timezone = columns[17] || null
        add(columns[1], code, population, at, timezone)
        add(columns[2], code, population, at, timezone)
        for (const alternate of columns[3].split(","))
            if (alternate) add(alternate, code, population, at, timezone)
    }

    const countryCode = (country: string) =>
        codes.get(normalise(COUNTRY_ALIASES[country] ?? country)) ?? null

    const lookup = (city: string, country: string) => {
        const code = countryCode(country)
        return code ? (best.get(`${normalise(city)}|${code}`) ?? null) : null
    }

    return {
        countryCode,
        locate: (city: string, country: string): Coordinates | null =>
            lookup(city, country)?.at ?? null,
        timezone: (city: string, country: string): string | null =>
            lookup(city, country)?.timezone ?? null,
    }
}
