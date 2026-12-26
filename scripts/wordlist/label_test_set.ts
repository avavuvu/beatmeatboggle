import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { rngFrom, shuffle } from "../../src/lib/server/generation/rng"
import { allWords, dataPath, loadWords, readDecisions, SCRIPTS_DIR, zipfOf } from "../lib"

const args = process.argv.slice(2)
const hasFlag = (name: string) => args.includes(`--${name}`)
const getArg = (name: string, fallback: string) => {
    const idx = args.indexOf(`--${name}`)
    return idx === -1 ? fallback : args[idx + 1]
}

const OUT_PATH = resolve(SCRIPTS_DIR, "wordlist", getArg("out", "test_set.tsv"))
const SEED = getArg("seed", "puzzle-test-v1")
const INIT_ONLY = hasFlag("init-only")
const RESET = hasFlag("reset")
const MIN_LENGTH = 4

type Label = "" | "play" | "bonus" | "remove" | "dirty"
type Stratum =
    | "core_high"
    | "core_mid"
    | "core_low"
    | "core_very_low"
    | "core_rare"
    | "core_flagged"
    | "stwl_only"

type TestRow = {
    word: string
    label: Label
    stratum: Stratum
}

const STRATUM_TARGETS: Record<Stratum, number> = {
    core_high: 40, // 3of6 clean, zipf >= 3.8
    core_mid: 80, // 3of6 clean, 3.0 <= zipf < 3.8
    core_low: 80, // 3of6 clean, 2.2 <= zipf < 3.0
    core_very_low: 50, // 3of6 clean, 1.5 <= zipf < 2.2
    core_rare: 50, // 3of6 clean, zipf < 1.5
    core_flagged: 40, // 3of6 flagged ($ + ^ & !), zipf >= 2.0
    stwl_only: 60, // STWL ∩ scrabble (not in 3of6)
}

const HEADER = "word\tlabel\tstratum"

const loadThreeOfSix = () => {
    const map = new Map<string, string>()
    const path = resolve(SCRIPTS_DIR, "wordlist/sources/3of6game.txt")
    for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
        const s = raw.trim().toLowerCase()
        if (!s) continue
        const last = s[s.length - 1]
        const flag = /[a-z]/.test(last) ? "" : last
        const word = s.replace(/[^a-z]+/g, "")
        if (!word) continue
        const existing = map.get(word)
        if (existing === undefined || existing !== "") map.set(word, flag)
    }
    return map
}

const loadDefinitions = (): Record<string, { text?: string; partOfSpeech?: string }> => {
    const path = dataPath("definitions.json")
    if (!existsSync(path)) return {}
    try {
        return JSON.parse(readFileSync(path, "utf8"))
    } catch {
        return {}
    }
}

const readTestSet = (path: string): TestRow[] =>
    readFileSync(path, "utf8")
        .split(/\r?\n/)
        .slice(1)
        .filter((line) => line.length > 0)
        .map((line) => {
            const [word, label, stratum] = line.split("\t")
            return { word, label: (label ?? "") as Label, stratum: stratum as Stratum }
        })

const writeTestSet = (path: string, rows: ReadonlyArray<TestRow>) => {
    const body = rows.map((r) => `${r.word}\t${r.label}\t${r.stratum}`).join("\n")
    writeFileSync(path, `${HEADER}\n${body}\n`, "utf8")
}

await loadWords()
const threeOfSix = loadThreeOfSix()
const decisions = readDecisions()
const definitions = loadDefinitions()

const buildStratifiedSample = (): TestRow[] => {
    const buckets: Record<Stratum, string[]> = {
        core_high: [],
        core_mid: [],
        core_low: [],
        core_very_low: [],
        core_rare: [],
        core_flagged: [],
        stwl_only: [],
    }

    for (const word of allWords()) {
        if (word.length < MIN_LENGTH) continue
        if (decisions.has(word)) continue

        const z = zipfOf(word)
        const flag = threeOfSix.get(word)

        if (flag === undefined) {
            buckets.stwl_only.push(word)
        } else if (flag !== "") {
            if (z >= 2.0) buckets.core_flagged.push(word)
        } else if (z >= 3.8) {
            buckets.core_high.push(word)
        } else if (z >= 3.0) {
            buckets.core_mid.push(word)
        } else if (z >= 2.2) {
            buckets.core_low.push(word)
        } else if (z >= 1.5) {
            buckets.core_very_low.push(word)
        } else {
            buckets.core_rare.push(word)
        }
    }

    const rng = rngFrom(SEED)
    const sampled: TestRow[] = []

    for (const [stratum, target] of Object.entries(STRATUM_TARGETS) as Array<[Stratum, number]>) {
        const pool = shuffle(rng, [...buckets[stratum]])
        const take = pool.slice(0, target)
        for (const word of take) {
            sampled.push({ word, label: "", stratum })
        }
    }

    // Shuffle presentation order so classification is blind to stratum
    return shuffle(rng, sampled)
}

let rows: TestRow[]
if (!RESET && existsSync(OUT_PATH)) {
    rows = readTestSet(OUT_PATH)
} else {
    rows = buildStratifiedSample()
    writeTestSet(OUT_PATH, rows)
}

if (INIT_ONLY) {
    const counts: Record<string, number> = {}
    for (const r of rows) counts[r.stratum] = (counts[r.stratum] ?? 0) + 1
    console.log(`initialized ${rows.length} stratified words in ${OUT_PATH}`)
    console.table(counts)
    process.exit(0)
}

if (!process.stdin.isTTY) {
    console.error("This TUI requires an interactive terminal (TTY). Run with --init-only to just generate the sample.")
    process.exit(1)
}

// ---------------------------------------------------------------------------
// Interactive single-keystroke TUI
// ---------------------------------------------------------------------------

const ANSI = {
    clear: "\x1b[2J\x1b[H",
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    red: "\x1b[31m",
    magenta: "\x1b[35m",
    cyan: "\x1b[36m",
    hideCursor: "\x1b[?25l",
    showCursor: "\x1b[?25h",
}

const colorLabel = (label: Label) => {
    switch (label) {
        case "play":
            return `${ANSI.green}play${ANSI.reset}`
        case "bonus":
            return `${ANSI.yellow}bonus${ANSI.reset}`
        case "remove":
            return `${ANSI.red}remove${ANSI.reset}`
        case "dirty":
            return `${ANSI.magenta}dirty${ANSI.reset}`
        default:
            return `${ANSI.dim}—${ANSI.reset}`
    }
}

const findNextUnlabeled = (from = 0) => {
    for (let i = from; i < rows.length; i++) {
        if (rows[i].label === "") return i
    }
    for (let i = 0; i < from; i++) {
        if (rows[i].label === "") return i
    }
    return -1
}

let currentIndex = findNextUnlabeled(0)
const history: number[] = []
let showInfo = false

const render = () => {
    const labeled = rows.filter((r) => r.label !== "").length
    const counts = { play: 0, bonus: 0, remove: 0, dirty: 0 }
    for (const r of rows) {
        if (r.label !== "") counts[r.label]++
    }

    const barWidth = 32
    const filled = Math.round((labeled / Math.max(1, rows.length)) * barWidth)
    const bar = `${"█".repeat(filled)}${"░".repeat(barWidth - filled)}`

    const lines: string[] = []
    lines.push(`${ANSI.bold}Wordlist Test Set Classifier${ANSI.reset}  ${ANSI.dim}${OUT_PATH.replace(SCRIPTS_DIR + "/", "scripts/")}${ANSI.reset}`)
    lines.push(`${bar}  ${labeled}/${rows.length}  (${ANSI.green}play:${counts.play}${ANSI.reset}  ${ANSI.yellow}bonus:${counts.bonus}${ANSI.reset}  ${ANSI.red}remove:${counts.remove}${ANSI.reset}${counts.dirty ? `  ${ANSI.magenta}dirty:${counts.dirty}${ANSI.reset}` : ""})`)
    lines.push("")

    if (currentIndex === -1) {
        lines.push(`${ANSI.green}${ANSI.bold}All ${rows.length} words classified!${ANSI.reset}`)
        lines.push("")
        lines.push(`Press ${ANSI.bold}u${ANSI.reset} to undo last, or ${ANSI.bold}q${ANSI.reset} to exit.`)
    } else {
        const row = rows[currentIndex]
        lines.push(`    ${ANSI.bold}${ANSI.cyan}${row.word.toUpperCase()}${ANSI.reset}`)
        lines.push("")

        if (showInfo) {
            const flag = threeOfSix.get(row.word)
            const src = flag === undefined ? "STWL∩scrabble" : flag === "" ? "3of6 clean" : `3of6 (${flag})`
            lines.push(`    ${ANSI.dim}zipf=${zipfOf(row.word).toFixed(2)}  source=${src}  stratum=${row.stratum}${ANSI.reset}`)
            const def = definitions[row.word]
            if (def?.text) {
                lines.push(`    ${ANSI.dim}${def.partOfSpeech ? `(${def.partOfSpeech}) ` : ""}${def.text.slice(0, 90)}${ANSI.reset}`)
            }
            lines.push("")
        } else {
            lines.push(`    ${ANSI.dim}(blind mode — press 'i' to peek at zipf/source/def)${ANSI.reset}`)
            lines.push("")
        }

        lines.push(
            `  [${ANSI.green}${ANSI.bold}p${ANSI.reset}/1] play (target)    ` +
                `[${ANSI.yellow}${ANSI.bold}b${ANSI.reset}/2] bonus    ` +
                `[${ANSI.red}${ANSI.bold}r${ANSI.reset}/3] remove    ` +
                `[${ANSI.magenta}${ANSI.bold}d${ANSI.reset}/4] dirty`
        )
        lines.push(
            `  ${ANSI.dim}[u/⌫] undo   [s] skip   [i] toggle info   [q] save & quit${ANSI.reset}`
        )
    }

    if (history.length > 0) {
        const recent = history
            .slice(-5)
            .reverse()
            .map((idx) => `${rows[idx].word}:${colorLabel(rows[idx].label)}`)
            .join("   ")
        lines.push("")
        lines.push(`  ${ANSI.dim}recent:${ANSI.reset} ${recent}`)
    }

    process.stdout.write(ANSI.clear + lines.join("\n") + "\n")
}

const cleanup = () => {
    process.stdout.write(ANSI.showCursor)
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    process.stdin.pause()
}

const classify = (label: Label) => {
    if (currentIndex === -1) return
    rows[currentIndex].label = label
    writeTestSet(OUT_PATH, rows)
    history.push(currentIndex)
    currentIndex = findNextUnlabeled(currentIndex + 1)
    render()
}

process.stdin.setRawMode(true)
process.stdin.resume()
process.stdin.setEncoding("utf8")
process.stdout.write(ANSI.hideCursor)
render()

process.stdin.on("data", (key: string) => {
    if (key === "\x03" || key === "q" || key === "Q") {
        cleanup()
        const done = rows.filter((r) => r.label !== "").length
        console.log(`Saved ${done}/${rows.length} labels to ${OUT_PATH}`)
        process.exit(0)
    }

    if (key === "p" || key === "P" || key === "1" || key === "\x1b[C") {
        classify("play")
    } else if (key === "b" || key === "B" || key === "2" || key === "\x1b[B") {
        classify("bonus")
    } else if (key === "r" || key === "R" || key === "3" || key === "\x1b[D") {
        classify("remove")
    } else if (key === "d" || key === "D" || key === "4") {
        classify("dirty")
    } else if (key === "u" || key === "U" || key === "\x7f" || key === "\b") {
        const prev = history.pop()
        if (prev !== undefined) {
            rows[prev].label = ""
            writeTestSet(OUT_PATH, rows)
            currentIndex = prev
            render()
        }
    } else if (key === "s" || key === "S") {
        if (currentIndex !== -1) {
            currentIndex = findNextUnlabeled(currentIndex + 1)
            render()
        }
    } else if (key === "i" || key === "I") {
        showInfo = !showInfo
        render()
    }
})

process.on("SIGINT", () => {
    cleanup()
    process.exit(0)
})
