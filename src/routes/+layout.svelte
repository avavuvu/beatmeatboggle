<script lang="ts">
    import "../styles/index.css"
    import { onMount } from "svelte"
    import { hydrateAccount } from "$lib/account"
    import { startSettingsSync } from "$lib/account/settingsSync.svelte"
    import { description, siteUrl } from "$lib/constants"
    import preferences from "$lib/Preferences.svelte"

    let { children } = $props()

    onMount(() => {
        hydrateAccount()
        return startSettingsSync()
    })

    $effect(() => {
        document.body!.setAttribute(
            "data-theme",
            preferences.settings.darkMode.value ? "dark" : "light"
        )
    })
</script>

<svelte:head>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="icon" type="image/png" sizes="48x48" href="/favicon.png" />
    <link rel="icon" type="image/x-icon" href="/favicon.ico" />

    <meta name="author" content="Ava Dinh-Vu" />

    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Beat Me at Boggle" />
    <meta property="og:image" content={`${siteUrl}/img.png`} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />

    {@html `<script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "Beat Me at Boggle",
        url: siteUrl,
        description: description,
        author: {
            "@type": "Person",
            name: "Ava Dinh-Vu",
        },
    })}<\/script>`}
</svelte:head>
{@render children()}
