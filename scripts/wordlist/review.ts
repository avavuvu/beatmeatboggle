import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { generateBoard } from "../../src/lib/server/generateBoard"
import { solve } from "../../src/lib/dictionary/solver"
import { allWords, dataPath, inflectionOf, loadWords, readDecisions, SCRIPTS_DIR, zipfOf } from "../lib"

const getArgument = (name: string, fallback: number) => {
    const index = process.argv.indexOf(`--${name}`)
    return index === -1 ? fallback : Number(process.argv[index + 1])
}

const CUTOFF = getArgument("cutoff", 3)
const BORDER = getArgument("border", 0.05)
const BOARD_COUNT = getArgument("boards", 300)
const MINIMUM_TARGET_LENGTH = 4
const CUTOFFS_TO_COMPARE = [3, 3.5, 4, 4.5]
const BOARD_SIZES = [4, 5]

const WORDLIST_DIR = resolve(SCRIPTS_DIR, "wordlist")
const OUTPUT_DIR = dataPath("wordlist_review")
mkdirSync(OUTPUT_DIR, { recursive: true })

const readLines = (path: string) =>
    readFileSync(path, "utf8")
        .split("\n")
        .map((line) => line.trim().toLowerCase())
        .filter((line) => line.length > 0)

const normalise = (word: string) => word.replace(/[^a-z]+/g, "")

const formatZipf = (zipf: number) => zipf.toFixed(2)

const writeTable = (name: string, header: ReadonlyArray<string>, rows: ReadonlyArray<ReadonlyArray<string | number>>) => {
    const text = [header, ...rows].map((row) => row.join("\t")).join("\n")
    writeFileSync(resolve(OUTPUT_DIR, name), `${text}\n`)
}

await loadWords()

const commonCore = new Set(readLines(resolve(WORDLIST_DIR, "sources/3of6game.txt")).map(normalise))
const decisions = readDecisions()
const isReviewed = (word: string) => decisions.has(word)
const isTargetSource = (word: string) => {
    const decision = decisions.get(word)
    return decision === undefined ? commonCore.has(word) : decision === "target"
}
const crosswordScores = new Map(
    readLines(resolve(WORDLIST_DIR, "sources/spreadthewordlist.dict")).map((line) => {
        const [word, score] = line.split(";")
        return [word, Number(score)] as const
    })
)

const dictionary = allWords()
const isPlural = (word: string) => inflectionOf(word) === "plural"
const getCrosswordScore = (word: string) => crosswordScores.get(word) ?? ""

const isTargetEligible = (word: string, cutoff: number) =>
    word.length >= MINIMUM_TARGET_LENGTH &&
    isTargetSource(word) &&
    zipfOf(word) >= cutoff

const pruneCandidates = dictionary
    .filter((word) => !commonCore.has(word) && !isReviewed(word))
    .toSorted((a, b) => zipfOf(b) - zipfOf(a))

writeTable(
    "prune_candidates.tsv",
    ["word", "zipf", "crossword_score", "length"],
    pruneCandidates.map((word) => [word, formatZipf(zipfOf(word)), getCrosswordScore(word), word.length])
)

const coreCandidates = dictionary.filter(
    (word) => word.length >= MINIMUM_TARGET_LENGTH && isTargetSource(word)
)

const borderline = coreCandidates
    .filter((word) => Math.abs(zipfOf(word) - CUTOFF) <= BORDER)
    .toSorted((a, b) => zipfOf(b) - zipfOf(a))

writeTable(
    "targets_borderline.tsv",
    ["word", "zipf", "side", "plural"],
    borderline.map((word) => [
        word,
        formatZipf(zipfOf(word)),
        zipfOf(word) >= CUTOFF ? "in" : "out",
        isPlural(word) ? "yes" : "",
    ])
)

const eligible = coreCandidates.filter((word) => isTargetEligible(word, CUTOFF)).toSorted()
writeFileSync(resolve(OUTPUT_DIR, "target_eligible.txt"), `${eligible.join("\n")}\n`)

const getAverage = (values: ReadonlyArray<number>) =>
    values.reduce((total, value) => total + value, 0) / Math.max(1, values.length)

const getBoardWords = (size: number) =>
    Array.from({ length: BOARD_COUNT }, (_, index) => {
        const letters = generateBoard("word", `review-${size}-${index}`, size).letters
        return [...solve(letters, size)].filter((word) => word.length >= MINIMUM_TARGET_LENGTH)
    })

const getBoardRow = (size: number, boardWords: ReadonlyArray<ReadonlyArray<string>>, cutoff: number) => {
    const targetCounts = boardWords.map((words) => words.filter((word) => isTargetEligible(word, cutoff)).length)
    const singularCounts = boardWords.map(
        (words) => words.filter((word) => isTargetEligible(word, cutoff) && !isPlural(word)).length
    )
    const bonusCounts = boardWords.map(
        (words, index) => words.length - targetCounts[index]
    )

    return [
        `${size}x${size}`,
        cutoff.toFixed(1),
        getAverage(targetCounts).toFixed(0),
        getAverage(singularCounts).toFixed(0),
        getAverage(bonusCounts).toFixed(0),
        Math.min(...targetCounts),
        Math.max(...targetCounts),
    ]
}

const boardRows = BOARD_SIZES.flatMap((size) => {
    const boardWords = getBoardWords(size)
    return CUTOFFS_TO_COMPARE.map((cutoff) => getBoardRow(size, boardWords, cutoff))
})

writeTable("boards.tsv", ["size", "cutoff", "targets", "targets_without_plurals", "bonus", "fewest_targets", "most_targets"], boardRows)

console.log(`dictionary: ${dictionary.length} words`)
console.log(`prune candidates (not in 3of6game): ${pruneCandidates.length}`)
console.log(`target eligible at zipf ${CUTOFF}: ${eligible.length}`)
console.log(`borderline (zipf ${CUTOFF} ± ${BORDER}): ${borderline.length}`)
console.log("")
console.log(`word-dice boards (${BOARD_COUNT} per size), averages per board:`)
console.log("size  cutoff  targets  without plurals  bonus  fewest  most")
for (const [size, cutoff, targets, singular, bonus, fewest, most] of boardRows) {
    console.log(
        `${String(size).padEnd(6)}${String(cutoff).padEnd(8)}${String(targets).padEnd(9)}${String(singular).padEnd(17)}${String(bonus).padEnd(7)}${String(fewest).padEnd(8)}${most}`
    )
}
console.log("")
console.log("top prune candidates:", pruneCandidates.slice(0, 25).join(" "))
console.log(`wrote scripts/data/wordlist_review/`)
