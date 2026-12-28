import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { relative, resolve } from "node:path"
import { ROOT_DIR, SCRIPTS_DIR } from "../lib/paths"

interface ListedWord { word: string, isTarget: boolean, isSwear: boolean, zipf: string }

const SOURCE_PATH = resolve(ROOT_DIR, "dictionary/dinhvu_wordlist.tsv")
const STATIC_DIR = resolve(ROOT_DIR, "static")
const NO_DIRTY_BONUS = new Set(["chink", "chinks", "fag", "fags"])
const PREVIEW_LENGTH = 40

const readLines = (path: string) =>
    readFileSync(path, "utf8")
        .split(/\r?\n/)
        .filter((line) => line.length > 0)

const readListedWords = (): Array<ListedWord> => {
    const [header, ...lines] = readLines(SOURCE_PATH)
    const columns = header.split("\t")
    const [wordIndex, tierIndex, tagIndex, zipfIndex] = ["word", "tier", "tag", "zipf"].map((name) => {
        const index = columns.indexOf(name)
        if (index === -1) {
            throw new Error(`${SOURCE_PATH} has no ${name} column`)
        }
        return index
    })

    return lines.map((line) => {
        const values = line.split("\t")
        return {
            word: values[wordIndex],
            isTarget: values[tierIndex] === "target",
            isSwear: values[tagIndex] === "swear",
            zipf: values[zipfIndex],
        }
    })
}

const getFirstColumn = (line: string) => line.split("\t")[0]

const reportChanges = (path: string, lines: ReadonlyArray<string>) => {
    const words = lines.map(getFirstColumn)
    const previousWords = existsSync(path) ? readLines(path).map(getFirstColumn) : []
    const next = new Set(words)
    const previous = new Set(previousWords)
    const added = words.filter((word) => !previous.has(word))
    const dropped = previousWords.filter((word) => !next.has(word))

    console.log(`${relative(ROOT_DIR, path)}: ${words.length} words (${added.length} added, ${dropped.length} dropped)`)
    for (const [label, changes] of Object.entries({ added, dropped })) {
        if (changes.length > 0) {
            const ending = changes.length > PREVIEW_LENGTH ? " ..." : ""
            console.log(`  ${label}: ${changes.slice(0, PREVIEW_LENGTH).join(" ")}${ending}`)
        }
    }
}

const listedWords = readListedWords().toSorted((a, b) => (a.word < b.word ? -1 : 1))
const getWord = ({ word }: ListedWord) => word
const isDirty = ({ word, isSwear }: ListedWord) => isSwear && !NO_DIRTY_BONUS.has(word)

const outputs = [
    { path: resolve(STATIC_DIR, "wordList.txt"), lines: listedWords.map(getWord) },
    { path: resolve(STATIC_DIR, "targetWords.txt"), lines: listedWords.filter(({ isTarget }) => isTarget).map(getWord) },
    { path: resolve(STATIC_DIR, "dirtyWords.txt"), lines: listedWords.filter(isDirty).map(getWord) },
    { path: resolve(SCRIPTS_DIR, "wordlist/wordfreq_en.tsv"), lines: listedWords.map(({ word, zipf }) => `${word}\t${zipf}`) },
]

const shouldWrite = process.argv.includes("--write")
for (const { path, lines } of outputs) {
    reportChanges(path, lines)
    if (shouldWrite) {
        writeFileSync(path, `${lines.join("\n")}\n`)
    }
}
console.log(shouldWrite ? "Written." : "Nothing written. Add --write to save.")
