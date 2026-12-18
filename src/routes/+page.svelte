<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import { browser } from "$app/environment"
    import { description, siteUrl, title } from "$lib/constants"
    import { onMount } from "svelte"
    import { wrappedVisible } from "$lib/wrappedRelease"

    const playedBefore = browser && localStorage.length > 1

    let showWrapped = $state(false)

    onMount(() => {
        showWrapped = wrappedVisible()
    })

    const gameSchema = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: title,
        url: siteUrl,
        description,
        applicationCategory: "GameApplication",
        genre: "Word game",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
    }
</script>

<Head />

<svelte:head>
    {@html `<script type="application/ld+json">${JSON.stringify(gameSchema)}<\/script>`}
</svelte:head>

<svg
    class="max-w-3xl mx-auto mt-4"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="-6 -6 716 288"
    width="100%"
    height="100%"
>
    <path
        d="M460,76.12c-11.43-2.63-23.38-4.33-32.45,4.68-6.39,6.35-9.38,15.92-8,24.79,1.7,10.91,10.11,18.83,20.55,21.7,11.87,3.26,24.01-.11,34.03-6.8,18.39-12.29,31.22-36.79,21.11-58.32-9.36-19.93-31.52-35.07-51.54-42.54-20.25-7.56-44.5-7.97-60.77,8.21-7.69,7.65-13.43,18.23-17.56,28.18-3.61,8.7-5.87,17.96-6.29,27.38-1.59,35.38,23.89,64.83,55.47,77.47,34.55,13.83,74.66,7.13,100.99-19.75,3.66-3.73,6.96-7.77,10.03-11.99,1.14-1.56-1.46-3.06-2.59-1.51-20.83,28.65-55.21,42.56-90.07,35.59-29.58-5.91-57.94-26.08-67.55-55.54-4.98-15.28-4.12-31.62,1.28-46.66,6.89-19.19,19.66-38.81,41.01-42.75s42.1,5.11,58.57,16.72c17.34,12.22,34.44,31.04,28.13,53.79s-37.64,47.86-61.77,31.92c-10.32-6.82-13-20.24-7.65-31.1,2.25-4.58,5.86-8.53,10.49-10.77,7.55-3.64,16.01-1.58,23.77.21,1.88.43,2.68-2.46.8-2.89h0Z"
    /><path
        d="M69.89,226.47c-14.93-18.11-28.79-37.19-40.56-57.51-11.48-19.82-21.58-41.37-25.13-64.19-3.16-20.28.1-46.32,17.6-59.85,12.62-9.76,29.72-4.23,40.98,4.82,9.5,7.63,17.3,18.51,20.06,30.49,1.31,5.71,1.33,11.75-.62,17.32-1.18,3.38-3.13,6.36-5.74,8.81-1.42,1.34-13.5,8.84-11.53,2.02.91-3.14,7.5-5.51,10.15-6.49,4.24-1.57,8.7-2.55,13.16-3.27,19.89-3.21,40.99-1.93,60.81,1.14,23.24,3.59,47.04,13.29,64.93,28.78,13.66,11.83,22.4,28.81,15.12,46.63-8.05,19.69-28.94,32.51-47.86,39.98-24.59,9.71-51.96,12.61-78,7.95-1.89-.34-2.7,2.55-.8,2.89,25.94,4.65,53.13,2.08,77.78-7.25,19.28-7.29,39.68-19.38,49.64-38.19,24.66-46.51-44.26-78.05-79.5-83.6-22.13-3.49-46.3-5.14-68.33-.19-6.06,1.36-19.37,4.61-20.53,12.3-.59,3.88,2.8,5.47,6.18,5.1,5.66-.61,10.85-4.88,14.08-9.33,15.44-21.27-5.38-51.59-24.33-62.34-12.09-6.86-28.34-8.68-39.23,1.54-8.15,7.63-13.7,18.5-16.25,29.26-5.59,23.59,1.57,48.5,10.97,70.12,11.14,25.6,26.76,49.21,43.74,71.27,3.62,4.7,7.32,9.33,11.09,13.91,1.23,1.49,3.34-.64,2.12-2.12h0Z"
    /><path
        d="M152.93,69.58c-2.19-17.9-4.34-41.02,6.26-56.95,6.28-9.44,17.04-11.68,27.27-7.57,26.09,10.49,37.69,44.38,30.04,69.94-1.18,3.95-2.79,9.14-5.72,12.16-1.75,1.8-1.02-.11-.64-1.99.24-1.19.62-2.32,1.02-3.46.58-1.64,1.26-3.24,2.01-4.81,2.75-5.76,6.49-11,11.01-15.5,8.84-8.8,20.36-14.59,32.47-17.33,21.8-4.93,49.48-.04,61.28,21,6.8,12.11,6.27,26.68,2.79,39.73-5.89,22.1-19.32,41.98-33.48,59.61-4.84,6.03-9.91,11.86-15.12,17.57-1.3,1.42.82,3.55,2.12,2.12,18.57-20.37,36.52-43.01,46.32-69.08,5.5-14.62,8.33-31.54,2.32-46.47-10.05-24.98-39.84-32.48-64.17-27.96-13.33,2.47-26.16,8.56-35.96,18-5.09,4.9-9.33,10.72-12.34,17.12-1.76,3.74-3.96,8.36-3.61,12.55.29,3.43,3.01,4.08,5.38,1.86,5.92-5.56,8.29-16.52,9.28-24.21,1.04-8.1.42-16.37-1.72-24.24-3.78-13.87-12.3-26.95-24.27-35.09-9.17-6.24-21.65-9.53-31.56-2.96-13.92,9.23-15.61,29.91-15.5,44.93.05,7.04.65,14.07,1.5,21.05.23,1.89,3.23,1.92,3,0h0Z"
    /><path
        d="M558.46,187.63c4.04-38.07-5.06-76.39-.68-114.49.99-8.62,2.72-17.38,6.31-25.33,4.15-9.18,13.24-13.97,22.82-15.54,14.34-2.34,28.44,3.52,39.03,13,20.08,18,32.5,52.39,15.71,76.48-4.68,6.71-11.35,10.5-17.44,15.7s-4.45,9.94,2.34,13.47c15.19,7.9,30.3,15.27,44.1,25.53s29.04,23.84,30.24,41.46c.95,13.86-8.85,24.86-19.66,32.13-15.17,10.2-33.43,15.59-51.24,18.89-21.77,4.04-44.22,4.78-66.25,2.66-42.61-4.11-89.85-20.18-113.59-58.33-2.87-4.61-5.33-9.47-7.37-14.5-.72-1.77-3.62-.99-2.89.8,17.7,43.73,63.33,65.52,107.47,72.89,23.15,3.86,46.94,4.34,70.22,1.42,19.76-2.48,39.85-7.21,57.52-16.66,12.23-6.54,25.04-16.56,28.14-30.85,3.43-15.8-6.55-30.35-17.3-40.87-9.37-9.16-20.33-16.68-31.55-23.36-8.94-5.32-18.48-9.37-27.55-14.41-3.54-1.97-4.53-4.28-1.53-7.25,1.98-1.97,4.48-3.5,6.72-5.16,3.03-2.24,5.93-4.56,8.47-7.36,19.69-21.67,12.37-55.13-4.35-76.17-8.41-10.58-20.06-19.28-33.48-22.06-14.5-3.01-33.74,1.05-40.7,15.57-7.67,16.01-8.4,34.91-8.34,52.35.07,20.94,2.08,41.81,2.61,62.74.23,9.09.18,18.21-.78,27.26-.2,1.92,2.8,1.9,3,0h0Z"
    /></svg
>

<div class="text-foreground max-w-4xl mx-auto px-4">
    <h1 class="px-2">
        <span> Beat </span>
        <span> Me </span>
        <span> at </span>
        <span> Boggle </span>
    </h1>

    <main class="border">
        <div class="p-4 *>py-2">
            <h2 class="font-bold">My name is Ava and I like Boggle</h2>
            <p>So much so, I decided to make this online version.</p>
            <p>
                Every day, I play a game of Boggle. The next day, you try and
                beat my score.
            </p>
            <p>
                If you manage to beat me -- well, you don't get anything. Except
                maybe the satisfaction of knowing you're better at Boggle than
                me.
            </p>
        </div>
        {#if showWrapped}
            <div class="w-full bg-foreground grid grid-cols-2 text-surface gap-2">
                <a class="text-center" href="/play"> Play Today's Game! </a>
                <a class="bg-surface text-foreground w-full text-center border border-b-0" href="/wrapped">Boggle Wrapped 2026 </a>
            </div>
        {:else}
            <div class="w-full bg-foreground flex justify-center text-surface">
                <a class="" href="/play"> {">"} Play Today's Game! {"<"} </a>
            </div>
        {/if}
        <div class="w-full  flex justify-center">
        </div>
    </main>

    <aside class="border p-4 my-4">
        <ul
            class="flex gap-2 md:gap-6 flex-wrap justify-between sm:justify-start"
        >
            <li>
                <a class="underline" href="/stats"> stats </a>
            </li>
            <li>
                <a class="underline" href="/settings"> settings </a>
            </li>
            <li>
                <a class="underline" href="/account"> account </a>
            </li>

            <li>
                <a class="underline" href="/archive"> archive </a>
            </li>
            <li>
                <a class="underline" href="/practice"> practice </a>
            </li>
        </ul>
    </aside>

    <aside class="border p-4 my-4">
        <ul class="flex gap-3 gap-y-4 flex-wrap justify-between">
            <li>
                <a class="underline" href="/howtoplay"> how to play</a>
            </li>
            <li>
                <a class="underline" href="/about"> about </a>
            </li>
            <li>
                <a class="underline" href="/about/words">
                    about the dictionary
                </a>
            </li>
            <li>
                <a class="underline" href="/about/boards"> about the boards </a>
            </li>
            <li>
                <a class="underline" href="/checker"> word checker </a>
            </li>
            <li>
                <a class="underline" href="/solver"> solver </a>
            </li>
        </ul>
    </aside>
</div>

<style>
    /*.new {
        position: relative;
    }

    .new::after {
        content: "new!";
        position: absolute;
        font-size: xx-small;
        left: 50%;
        transform: translateX(-50%);
        bottom: -10px;
    }*/

    h1 span,
    main,
    aside {
        opacity: 0;
        animation: appear 1s forwards;
    }

    h1 span:nth-child(1) {
        animation-delay: 2s;
    }
    h1 span:nth-child(2) {
        animation-delay: 3s;
    }
    h1 span:nth-child(3) {
        animation-delay: 4s;
    }
    h1 span:nth-child(4) {
        animation-delay: 5s;
    }

    main {
        animation-delay: 0s;
    }

    aside {
        animation-delay: 0s;
    }

    @keyframes appear {
        to {
            opacity: 1;
        }
    }

    path {
        fill: transparent;
        stroke: var(--color-foreground);
        stroke-width: 8;
        stroke-dasharray: 3000;
        stroke-dashoffset: 3000;
        animation: draw 10s ease-in-out forwards;
    }

    @keyframes draw {
        0% {
            stroke-dashoffset: 3000;
        }
        60% {
            stroke-dashoffset: 0;
        }
        100% {
            stroke-dashoffset: 0;
        }
    }
</style>
