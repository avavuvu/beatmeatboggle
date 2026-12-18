import { percentileIn, round, scoreAgainstAva } from "./days"
import {
    WRAPPED_VERSION,
    WRAPPED_YEAR,
    type CompactCities,
    type CompactCityTuple,
    type Place,
    type PlacesWrapped,
    type WrappedDay,
    type WrappedPlay,
} from "./types"

export const BEST_MIN_PLAYERS = 50
export const BEST_MIN_GAMES = 500
export const SEARCH_MIN_GAMES = 5
const TOP_PLACES = 10

type Locate = (city: string, country: string) => [lat: number, long: number] | null

type Tally = {
    country: string
    city: string | null
    games: number
    percentiles: number
    players: Set<string>
}

const toRadians = Math.PI / 180

const centre = (cities: Place[]): Place["at"] => {
    let x = 0
    let y = 0
    let z = 0
    for (const { at, games } of cities) {
        if (!at) continue
        const [lat, long] = [at[0] * toRadians, at[1] * toRadians]
        x += games * Math.cos(lat) * Math.cos(long)
        y += games * Math.cos(lat) * Math.sin(long)
        z += games * Math.sin(lat)
    }
    if (x === 0 && y === 0 && z === 0) return null
    return [
        round(Math.atan2(z, Math.hypot(x, y)) / toRadians),
        round(Math.atan2(y, x) / toRadians),
    ]
}

export const buildPlaces = (
    daily: WrappedPlay[],
    days: Map<string, WrappedDay>,
    locate: Locate
): PlacesWrapped => {
    const tallies = new Map<string, Tally>()
    const add = (key: string, country: string, city: string | null, play: WrappedPlay, percentile: number) => {
        const tally = tallies.get(key) ?? { country, city, games: 0, percentiles: 0, players: new Set() }
        tally.games++
        tally.percentiles += percentile
        if (play.playerId) tally.players.add(play.playerId)
        tallies.set(key, tally)
    }

    for (const play of daily) {
        const day = days.get(play.dateKey)
        if (!day || !play.country) continue
        const percentile = percentileIn(day.scores, scoreAgainstAva(play, day).score)
        add(play.country, play.country, null, play, percentile)
        if (play.city) add(`${play.city}|${play.country}`, play.country, play.city, play, percentile)
    }

    const places = [...tallies.values()]
        .map(({ country, city, games, percentiles, players }) => ({
            country,
            city,
            games,
            players: players.size,
            averagePercentile: round(percentiles / games),
            at: city ? locate(city, country) : null,
        }))
        .sort((a, b) => b.games - a.games)

    const cities = places.filter((place) => place.city !== null)
    const countries = places
        .filter((place) => place.city === null)
        .map((place) => ({
            ...place,
            at: centre(cities.filter((city) => city.country === place.country)),
        }))

    return { version: WRAPPED_VERSION, year: WRAPPED_YEAR, countries, cities }
}

export const rankPlaces = (places: Place[]) =>
    places
        .filter((place) => place.players >= BEST_MIN_PLAYERS && place.games >= BEST_MIN_GAMES)
        .sort((a, b) => b.averagePercentile - a.averagePercentile)

export const rankSearchPlaces = (places: Place[]) =>
    places
        .filter((place) => place.games > SEARCH_MIN_GAMES)
        .sort((a, b) => b.averagePercentile - a.averagePercentile)

export const packCities = (cities: Place[]): CompactCities => {
    const countries: string[] = []
    const countryIndex = new Map<string, number>()

    const packed: CompactCityTuple[] = cities.map((place) => {
        let index = countryIndex.get(place.country)
        if (index === undefined) {
            index = countries.length
            countries.push(place.country)
            countryIndex.set(place.country, index)
        }
        return place.at
            ? [
                  place.city ?? "",
                  index,
                  place.games,
                  place.players,
                  place.averagePercentile,
                  place.at[0],
                  place.at[1],
              ]
            : [place.city ?? "", index, place.games, place.players, place.averagePercentile]
    })

    return { countries, cities: packed }
}

export const unpackCities = ({ countries, cities }: CompactCities): Place[] =>
    cities.map(([city, countryIndex, games, players, averagePercentile, lat, long]) => ({
        country: countries[countryIndex],
        city,
        games,
        players,
        averagePercentile,
        at: lat !== undefined && long !== undefined ? [lat, long] : null,
    }))

export const summarisePlaces = ({ countries, cities }: PlacesWrapped) => {
    const rankedCountries = rankPlaces(countries)
    const rankedCities = rankPlaces(cities)
    return {
        countries: countries.length,
        cities: cities.length,
        topCountries: rankedCountries.slice(0, TOP_PLACES),
        topCities: rankedCities.slice(0, TOP_PLACES),
        bestCountry: rankedCountries[0] ?? null,
        bestCity: rankedCities[0] ?? null,
    }
}

export const facing = ([lat, long]: [number, number]): [number, number] => [-90 - long, lat]

const normalise = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[.,']/g, "")
        .replace(/\s+/g, " ")
        .toLowerCase()
        .trim()

export const placeName = (place: Place) =>
    place.city ? `${place.city}, ${place.country}` : place.country

export const searchPlaces = (places: Place[], query: string, limit = 8) => {
    const needle = normalise(query)
    if (!needle) return []

    const score = (place: Place) => {
        const primary = normalise(place.city ?? place.country)
        if (primary === needle) return 3
        if (primary.startsWith(needle)) return 2
        if (primary.includes(needle)) return 1
        const full = normalise(placeName(place))
        if (full.includes(needle)) return 0
        return -1
    }

    const matches: Array<{ place: Place; rank: number }> = []
    for (const place of places) {
        const rank = score(place)
        if (rank >= 0) matches.push({ place, rank })
    }

    return matches
        .sort((a, b) => b.rank - a.rank || b.place.games - a.place.games)
        .slice(0, limit)
        .map(({ place }) => place)
}
