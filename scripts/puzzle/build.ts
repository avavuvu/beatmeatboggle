import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { constructWord } from "../../src/lib/server/generation/word"
import { loadSeedPoolFromDisk, seedPool } from "../../src/lib/server/generation/pool"
import { pick, rngFrom } from "../../src/lib/server/generation/rng"
import { getMaximumScore, type Puzzle } from "../../src/lib/puzzle/puzzle"
import { dataPath, loadWords, ROOT_DIR } from "../lib"
import { evaluateBoard, getBoardWords, pickBest, type Candidate, type Requirements } from "./select"
import { classifyWords, type PuzzleWord } from "./words"

const getArgument = (name: string, fallback: string) => {
    const index = process.argv.indexOf(`--${name}`)
    return index === -1 ? fallback : process.argv[index + 1]
}

const SIZE = 4
const CUTOFF = Number(getArgument("cutoff", "3"))
const BOARD_COUNT = Number(getArgument("boards", "40000"))
const SEED = getArgument("seed", "puzzle-test-1")
const PUZZLES_PER_BAND = 4
const KEY_WORD_MINIMUM_ZIPF = 3.3
const RANK_NAMES = [
    "Bambino",
    "Newbie",
    "Rookie",
    "Up-and-comer",
    "Hotshot",
    "Expert",
    "Maven",
    "Guru",
    "Icon",
    "Grandmaster",
] as const
const RANK_SHARES = [0, 0.03, 0.07, 0.13, 0.21, 0.31, 0.44, 0.6, 0.79, 1]
const LISTED_BONUS_WORDS = 20
const OUTPUT_PATH = resolve(ROOT_DIR, "src/lib/puzzle/testPuzzles.json")
const REVIEW_PATH = dataPath("puzzle_review.txt")

const BANDS: ReadonlyArray<Requirements> = [
    { minimumTargets: 23, maximumTargets: 27, minimumLongTargets: 3 },
    { minimumTargets: 33, maximumTargets: 37, minimumLongTargets: 4 },
    { minimumTargets: 43, maximumTargets: 47, minimumLongTargets: 6 },
]

const getWordsOfKind = (candidate: Candidate, kind: PuzzleWord["kind"]) =>
    candidate.words
        .filter((word) => word.kind === kind)
        .map((word) => word.word)
        .toSorted((a, b) => a.length - b.length || (a < b ? -1 : 1))

const createPuzzle = (candidate: Candidate): Puzzle => {
    const puzzle: Puzzle = {
        id: `test-${candidate.grid.letters.join("")}`,
        grid: candidate.grid,
        keyWord: candidate.keyWord,
        targets: getWordsOfKind(candidate, "target"),
        bonusWords: getWordsOfKind(candidate, "bonus"),
        dirtyWords: getWordsOfKind(candidate, "dirty"),
        ranks: [],
    }
    const maximum = getMaximumScore(puzzle)

    return {
        ...puzzle,
        ranks: RANK_SHARES.map((share, index) => ({
            name: RANK_NAMES[index],
            points: Math.round(share * maximum),
        })),
    }
}

const describeWord = (word: PuzzleWord) =>
    `${word.word} ${word.zipf.toFixed(2)}${word.isDoubtful ? "?" : ""}`

const describeCandidate = (candidate: Candidate, index: number) => {
    const rows = Array.from({ length: SIZE }, (_, row) =>
        candidate.grid.letters.slice(row * SIZE, (row + 1) * SIZE).join(" ")
    )
    const bonusWords = candidate.words
        .filter((word) => word.kind === "bonus")
        .toSorted((a, b) => b.zipf - a.zipf)

    return [
        `${index + 1}. ${candidate.keyWord}`,
        ...rows,
        `targets ${candidate.targets.length} (${candidate.countedTargets} without plurals), long ${candidate.longTargets}, bonus ${bonusWords.length}, doubtful ${candidate.doubtfulWords}`,
        `targets, rarest first: ${candidate.targets.toSorted((a, b) => a.zipf - b.zipf).map(describeWord).join(", ")}`,
        `bonus, most common first: ${bonusWords.slice(0, LISTED_BONUS_WORDS).map(describeWord).join(", ")}`,
        "",
    ].join("\n")
}

await loadWords()
await loadSeedPoolFromDisk()

const dictionary = classifyWords(CUTOFF)
const keyWords = seedPool(SIZE)
    .words.map((entry) => entry.word)
    .filter((word) => {
        const entry = dictionary.get(word)
        return (
            entry !== undefined &&
            entry.kind === "target" &&
            !entry.isDoubtful &&
            !entry.isPlural &&
            entry.zipf >= KEY_WORD_MINIMUM_ZIPF
        )
    })

const candidates: Array<Array<Candidate>> = BANDS.map(() => [])
for (let index = 0; index < BOARD_COUNT; index++) {
    const random = rngFrom(`${SEED}-${index}`)
    const keyWord = pick(random, keyWords)
    const grid = { size: SIZE, letters: constructWord(random, SIZE, keyWord) }
    const words = getBoardWords(grid, dictionary)

    for (const [bandIndex, requirements] of BANDS.entries()) {
        const candidate = evaluateBoard(grid, keyWord, words, requirements)
        if (candidate) {
            candidates[bandIndex].push(candidate)
        }
    }
}

const usedFamilies = new Set<string>()
const selected = candidates.flatMap((band, index) => {
    const picked = pickBest(band, PUZZLES_PER_BAND, usedFamilies)
    if (picked.length < PUZZLES_PER_BAND) {
        throw new Error(`only ${picked.length} boards fit band ${index + 1}, raise --boards`)
    }
    return picked
})

writeFileSync(OUTPUT_PATH, `${JSON.stringify(selected.map(createPuzzle), null, 4)}\n`)
writeFileSync(REVIEW_PATH, selected.map(describeCandidate).join("\n"))

console.log(`${keyWords.length} key words, ${BOARD_COUNT} boards, fitting per band: ${candidates.map((band) => band.length).join(", ")}`)
console.log(selected.map(describeCandidate).join("\n"))
console.log(`wrote ${OUTPUT_PATH} and ${REVIEW_PATH}`)
