import { readFileSync } from "node:fs"
import { and, eq, isNotNull } from "drizzle-orm"
import { db } from "../../db"
import { accounts } from "../../db/schema"
import { siteUrl } from "../../src/lib/constants"
import { sendEmail } from "../../src/lib/server/email"
import { createUnsubscribeToken } from "../../src/lib/server/session"

const args = process.argv.slice(2)
const shouldSend = args.includes("--send")
const subjectFlag = args.indexOf("--subject")
const subject = subjectFlag !== -1 ? args[subjectFlag + 1] : null
const templatePath = args.find(
    (arg, index) => !arg.startsWith("--") && index !== subjectFlag + 1
)

if (!templatePath) {
    console.error("Usage: bun run scripts/email/broadcast.ts <template.html> --subject <subject> [--send]")
    process.exit(1)
}

const template = readFileSync(templatePath, "utf8")

const recipients = await db
    .select({ playerId: accounts.playerId, email: accounts.email })
    .from(accounts)
    .where(and(eq(accounts.marketingOptIn, true), isNotNull(accounts.email)))

console.log(`${recipients.length} opted-in recipients`)

if (!shouldSend) {
    console.log("dry run, pass --send to deliver")
    process.exit(0)
}

if (!subject) {
    console.error("--subject is required when sending")
    process.exit(1)
}

const RATE_DELAY_MS = 100
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let sent = 0
for (const recipient of recipients) {
    if (!recipient.email) continue
    const token = createUnsubscribeToken(recipient.playerId)
    const unsubscribeUrl = `${siteUrl}/email/unsubscribe?token=${encodeURIComponent(token)}`
    const html = template.replaceAll("{{unsubscribe_url}}", unsubscribeUrl)

    await sendEmail({
        to: recipient.email,
        subject,
        html,
        headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
    })

    sent++
    if (sent < recipients.length) await sleep(RATE_DELAY_MS)
}

console.log(`sent ${sent} emails`)
