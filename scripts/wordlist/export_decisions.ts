import { DECISIONS_PATH, readDecisions, readOnlyDb, writeDecisions, type DecisionRow } from "../lib"

const sql = readOnlyDb()

const previous = readDecisions()
const rows = (await sql`
    select word, decision, coalesce(note, '') as note from word_decisions order by word
`) as Array<DecisionRow>

const current = new Map(rows.map((row) => [row.word, row.decision]))
const changes: Array<string> = []
for (const [word, decision] of current) {
    const before = previous.get(word)
    if (before !== decision) {
        changes.push(`${word}: ${before ?? "none"} -> ${decision}`)
    }
}
for (const [word, decision] of previous) {
    if (!current.has(word)) {
        changes.push(`${word}: ${decision} -> none`)
    }
}

writeDecisions(rows)
console.log(`${rows.length} decisions, ${changes.length} changed, wrote ${DECISIONS_PATH}`)
for (const change of changes) {
    console.log(`  ${change}`)
}
