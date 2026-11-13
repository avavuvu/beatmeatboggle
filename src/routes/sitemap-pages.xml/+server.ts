import { siteUrl } from "$lib/constants"

export const prerender = true

// /archive/[date], /stats/[date] and /practice/play are patron-gated (they
// redirect crawlers), so only their public landing pages are listed here
const paths = [
    "/",
    "/play",
    "/howtoplay",
    "/solver",
    "/checker",
    "/practice",
    "/archive",
    "/stats",
    "/about",
    "/about/words",
    "/about/boards",
]

export const GET = () => {
    const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `    <url><loc>${siteUrl}${path}</loc></url>`).join("\n")}
</urlset>
`

    return new Response(body, {
        headers: { "Content-Type": "application/xml" },
    })
}
