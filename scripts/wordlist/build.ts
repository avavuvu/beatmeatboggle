import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { basename, resolve } from "node:path"
import { readDecisions, ROOT_DIR, SCRIPTS_DIR } from "../lib"
import type { WordDecision } from "../../db/schema"

const SOURCES_DIR = resolve(SCRIPTS_DIR, "wordlist/sources")
const STATIC_DIR = resolve(ROOT_DIR, "static")
const TARGET_PATH = resolve(STATIC_DIR, "wordList.txt")
const DIRTY_PATH = resolve(STATIC_DIR, "dirtyWords.txt")
const SCRABBLE_PATH = resolve(STATIC_DIR, "scrabble.txt")

const MIN_LENGTH = 3
const MIN_LONG_LENGTH = 5
const STWL_REQUIRED_SCORE = 50

const readLines = (path: string) =>
    readFileSync(path, "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim().toLowerCase())
        .filter((line) => line.length > 0)

const build = (decisions: Map<string, WordDecision>) => {
    const words = new Set<string>()

    for (const raw of readLines(resolve(SOURCES_DIR, "3of6game.txt"))) {
        const word = raw.replace(/[^a-z]+/g, "")
        if (word.length >= MIN_LENGTH) words.add(word)
    }

    for (const [word, decision] of decisions) {
        if (decision !== "remove") words.add(word)
    }

    const stwl = new Set<string>()
    for (const raw of readLines(resolve(SOURCES_DIR, "spreadthewordlist.dict"))) {
        const [word, score] = raw.split(";")
        if (word.length >= MIN_LONG_LENGTH && Number(score) === STWL_REQUIRED_SCORE) {
            stwl.add(word)
        }
    }

    for (const word of readLines(SCRABBLE_PATH)) {
        if (word.length >= MIN_LONG_LENGTH && stwl.has(word)) {
            words.add(word)
        }
    }

    for (const [word, decision] of decisions) {
        if (decision === "remove") words.delete(word)
    }

    return [...words].sort()
}

const report = (path: string, words: ReadonlyArray<string>, current: ReadonlySet<string>) => {
    const next = new Set(words)
    const added = words.filter((word) => !current.has(word))
    const dropped = [...current].filter((word) => !next.has(word)).sort()
    console.log(`${basename(path)}: ${words.length} words (${added.length} added, ${dropped.length} dropped)`)
    if (added.length > 0) {
        console.log("  added:", added.slice(0, 40).join(" "), added.length > 40 ? "..." : "")
    }
    if (dropped.length > 0) {
        console.log("  dropped:", dropped.slice(0, 40).join(" "), dropped.length > 40 ? "..." : "")
    }
}

const decisions = readDecisions()
const words = build(decisions)
const dirty = [...decisions.entries()]
    .filter(([, decision]) => decision === "dirty")
    .map(([word]) => word)
    .sort()

report(TARGET_PATH, words, new Set(existsSync(TARGET_PATH) ? readLines(TARGET_PATH) : []))
report(DIRTY_PATH, dirty, new Set(existsSync(DIRTY_PATH) ? readLines(DIRTY_PATH) : []))

if (process.argv.includes("--write")) {
    writeFileSync(TARGET_PATH, `${words.join("\n")}\n`)
    writeFileSync(DIRTY_PATH, `${dirty.join("\n")}\n`)
    console.log(`wrote ${TARGET_PATH} and ${DIRTY_PATH}`)
}
