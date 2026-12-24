<script lang="ts">
    import { page } from "$app/state"
    import {
        description as fallbackDescription,
        siteUrl,
        title as siteTitle,
    } from "$lib/constants"

    const {
        title,
        description,
    }: {
        title?: string
        description?: string
    } = $props()

    const fullTitle = $derived(
        title ? `${title} – ${siteTitle}` : `${siteTitle} – a daily word challenge`
    )
    const metaDescription = $derived(description ?? fallbackDescription)
    // query params (?scrabble, ?letters=…) produce duplicates of the same page
    const canonical = $derived(`${siteUrl}${page.url.pathname}`)
</script>

<svelte:head>
    <title>{fullTitle}</title>
    <meta name="description" content={metaDescription} />
    <link rel="canonical" href={canonical} />
    <meta property="og:url" content={canonical} />
    <meta property="og:title" content={fullTitle} />
    <meta property="og:description" content={metaDescription} />
    <meta name="twitter:title" content={fullTitle} />
    <meta name="twitter:description" content={metaDescription} />
</svelte:head>
