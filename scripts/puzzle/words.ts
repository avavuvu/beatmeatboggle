import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { allWords, isPluralOnly, readDecisions, SCRIPTS_DIR, zipfOf } from "../lib"
import { MINIMUM_WORD_LENGTH } from "../../src/lib/puzzle/puzzle"

export type PuzzleWord = {
    word: string
    kind: "target" | "bonus" | "dirty"
    zipf: number
    isPlural: boolean
    isDoubtful: boolean
}

const SOURCES_DIR = resolve(SCRIPTS_DIR, "wordlist/sources")
const RARE_FLAG = "$"
const DOUBTFUL_MARGIN = 0.3
const NAME_MINIMUM_FILMS = 5
const NAME_LOWERCASE_SHARE = 0.3

const readSource = (name: string) => {
    const path = resolve(SOURCES_DIR, name)
    if (!existsSync(path)) {
        throw new Error(`missing word source ${path}`)
    }

    return readFileSync(path, "latin1").split(/\r?\n/).filter((line) => line.length > 0)
}

const loadCoreWords = () =>
    new Set(
        readSource("3of6game.txt")
            .filter((line) => !line.includes(RARE_FLAG))
            .map((line) => line.toLowerCase().replace(/[^a-z]+/g, ""))
    )

const loadLikelyNames = () => {
    const [header, ...lines] = readSource("subtlex_us.txt")
    const columns = header.split("\t")
    const filmsIndex = columns.indexOf("CDcount")
    const lowercaseIndex = columns.indexOf("Cdlow")
    if (filmsIndex === -1 || lowercaseIndex === -1) {
        throw new Error("subtlex_us.txt is missing CDcount or Cdlow")
    }

    const names = new Set<string>()
    for (const line of lines) {
        const values = line.split("\t")
        const films = Number(values[filmsIndex])
        const lowercaseFilms = Number(values[lowercaseIndex])
        if (films >= NAME_MINIMUM_FILMS && lowercaseFilms / films < NAME_LOWERCASE_SHARE) {
            names.add(values[0].toLowerCase())
        }
    }
    return names
}

export const classifyWords = (cutoff: number) => {
    const coreWords = loadCoreWords()
    const likelyNames = loadLikelyNames()
    const decisions = readDecisions()
    const words = new Map<string, PuzzleWord>()

    for (const word of allWords()) {
        const decision = decisions.get(word)
        if (word.length < MINIMUM_WORD_LENGTH || decision === "remove") {
            continue
        }

        const zipf = zipfOf(word)
        const isCore = coreWords.has(word)
        const isTarget = decision ? decision === "target" : isCore && zipf >= cutoff
        const isNearCutoff = isCore && Math.abs(zipf - cutoff) < DOUBTFUL_MARGIN

        words.set(word, {
            word,
            kind: decision === "dirty" ? "dirty" : isTarget ? "target" : "bonus",
            zipf,
            isPlural: isPluralOnly(word),
            isDoubtful: !decision && (isNearCutoff || (isTarget && likelyNames.has(word))),
        })
    }

    return words
}
