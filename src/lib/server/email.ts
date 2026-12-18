import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2"
import { siteUrl } from "../constants"

let client: SESv2Client | null = null

const getClient = () => {
    if (client) return client
    const region = process.env.SES_REGION
    const accessKeyId = process.env.SES_ACCESS_KEY_ID
    const secretAccessKey = process.env.SES_SECRET_ACCESS_KEY
    if (!region || !accessKeyId || !secretAccessKey) {
        throw new Error("SES_REGION, SES_ACCESS_KEY_ID and SES_SECRET_ACCESS_KEY must be set")
    }
    client = new SESv2Client({
        region,
        credentials: { accessKeyId, secretAccessKey },
    })
    return client
}

export type EmailMessage = {
    to: string
    subject: string
    html: string
    text?: string
    headers?: Record<string, string>
}

export const sendEmail = async ({ to, subject, html, text, headers }: EmailMessage) => {
    const from = process.env.EMAIL_FROM
    if (!from) throw new Error("EMAIL_FROM is not set")

    const headerList = headers
        ? Object.entries(headers).map(([Name, Value]) => ({ Name, Value }))
        : undefined

    await getClient().send(
        new SendEmailCommand({
            FromEmailAddress: from,
            Destination: { ToAddresses: [to] },
            Content: {
                Simple: {
                    Subject: { Data: subject, Charset: "UTF-8" },
                    Body: {
                        Html: { Data: html, Charset: "UTF-8" },
                        ...(text ? { Text: { Data: text, Charset: "UTF-8" } } : {}),
                    },
                    ...(headerList?.length ? { Headers: headerList } : {}),
                },
            },
        })
    )
}

export const loginLinkFor = (email: string, code: string) =>
    `${siteUrl}/auth/email?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`

export const sendLoginCodeEmail = async (to: string, code: string) => {
    const link = loginLinkFor(to, code)
    await sendEmail({
        to,
        subject: `Your Beat Me at Boggle sign-in code: ${code}`,
        text: `Your sign-in code is ${code}\n\nOr open this link: ${link}\n\nThis code expires in 10 minutes.`,
        html: `<p>Your sign-in code is <strong>${code}</strong></p><p><a href="${link}">Sign in to Beat Me at Boggle</a></p><p>This code expires in 10 minutes.</p>`,
    })
}
