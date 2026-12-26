import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { SCRIPTS_DIR } from "./paths"

export const WORD_DECISIONS = ["target", "bonus", "dirty", "remove"] as const
export type WordDecision = (typeof WORD_DECISIONS)[number]

export interface DecisionRow { word: string, decision: WordDecision, note: string }

export const DECISIONS_PATH = resolve(SCRIPTS_DIR, "wordlist/decisions.tsv")

const HEADER = "word\tdecision\tnote"

const isWordDecision = (value: string): value is WordDecision =>
    WORD_DECISIONS.some((decision) => decision === value)

export const readDecisions = (path = DECISIONS_PATH) => {
    const decisions = new Map<string, WordDecision>()
    for (const line of readFileSync(path, "utf8").split("\n").slice(1)) {
        if (line.length === 0) {
            continue
        }

        const [word, decision] = line.split("\t")
        if (!isWordDecision(decision)) {
            throw new Error(`unknown decision "${decision}" for "${word}"`)
        }

        decisions.set(word, decision)
    }
    return decisions
}

export const writeDecisions = (rows: ReadonlyArray<DecisionRow>, path = DECISIONS_PATH) => {
    const sorted = rows.toSorted((a, b) => (a.word < b.word ? -1 : 1))
    const lines = sorted.map((row) => [row.word, row.decision, row.note].join("\t"))
    writeFileSync(path, [HEADER, ...lines].join("\n") + "\n")
}
