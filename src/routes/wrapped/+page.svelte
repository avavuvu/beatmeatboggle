<script lang="ts">
    import Head from "@/styling/Head.svelte"
    import AsciiGlobe from "@/wrapped/AsciiGlobe.svelte"
    import GrowthChart from "@/wrapped/GrowthChart.svelte"
    import PlaceSearch from "@/wrapped/PlaceSearch.svelte"
    import ScrollBars from "@/wrapped/ScrollBars.svelte"
    import ScrollBoard from "@/wrapped/ScrollBoard.svelte"
    import ScrollRevealChart from "@/wrapped/ScrollRevealChart.svelte"
    import ScrollTable from "@/wrapped/ScrollTable.svelte"
    import ScrollTitle from "@/wrapped/ScrollTitle.svelte"
    import ScrollWordTable from "@/wrapped/ScrollWordTable.svelte"
    import SummaryCard from "@/wrapped/SummaryCard.svelte"
    import TailLogo from "@/wrapped/TailLogo.svelte"
    import { dateFromKey } from "$lib/constants"
    import { round } from "$lib/wrapped/days"
    import {
        BEST_MIN_GAMES,
        BEST_MIN_PLAYERS,
        placeName,
        rankPlaces,
        rankSearchPlaces,
        SEARCH_MIN_GAMES,
        unpackCities,
    } from "$lib/wrapped/places"
    import { localHours, playerProfile } from "$lib/wrapped/scroll"
    import type { CompactCities, Place, Wrapped } from "$lib/wrapped/types"
    import type { PageData } from "./$types"
    import { ava, community, countries } from "$lib/wrapped/staticData"
    import { markWrappedViewed } from "$lib/wrapped/offer"
    import { getDefinition } from "$lib/wiktionary/getWord"

    const { data }: { data: PageData } = $props()

    const formatDay = (dateKey: string) =>
        dateFromKey(dateKey).toLocaleDateString("en-AU", {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
        })

    const ordinal = (n: number) => {
        const mod100 = n % 100
        if (mod100 >= 11 && mod100 <= 13) return `${n}th`
        const mod10 = n % 10
        if (mod10 === 1) return `${n}st`
        if (mod10 === 2) return `${n}nd`
        if (mod10 === 3) return `${n}rd`
        return `${n}th`
    }

    const wordsInMillions = (
        Math.floor(community.wordsSubmitted / 100_000) / 10
    ).toFixed(1)

    let player = $state.raw<Wrapped | null>(null)
    let loadedSubject = $state<string | null | undefined>(undefined)
    const loadingPlayer = $derived(
        data.subject !== null && loadedSubject !== data.subject
    )

    $effect(() => {
        const subject = data.subject
        if (!subject) {
            player = null
            loadedSubject = null
            return
        }
        let cancelled = false
        fetch(`/api/wrapped?subject=${subject}`)
            .then((response) =>
                response.ok ? (response.json() as Promise<Wrapped>) : null
            )
            .then((loaded) => {
                if (cancelled) return
                player = loaded
                loadedSubject = subject
                if (loaded && data.own) markWrappedViewed(subject)
            })
            .catch(() => {
                if (cancelled) return
                player = null
                loadedSubject = subject
            })
        return () => {
            cancelled = true
        }
    })

    let cities = $state.raw<Place[] | null>(null)
    let loadingCities = $state(false)
    const loadCities = () => {
        if (cities || loadingCities) return
        loadingCities = true
        fetch("/wrapped/cities.json")
            .then((response) =>
                response.ok ? (response.json() as Promise<CompactCities>) : null
            )
            .then((loaded) => {
                if (loaded) cities = unpackCities(loaded)
            })
            .catch(() => {})
            .finally(() => {
                loadingCities = false
            })
    }

    const officialCountries = rankPlaces(countries)
    const officialCities = $derived(rankPlaces(cities ?? []))
    const rankedCountries = rankSearchPlaces(countries)
    const rankedCities = $derived(rankSearchPlaces(cities ?? []))

    const wordOfYear = $derived(player?.wordOfTheYear ?? null)
    let wordOfYearDefinition = $state.raw<{ text: string; wiktionaryLink: string } | null>(null)
    $effect(() => {
        const word = wordOfYear?.word
        wordOfYearDefinition = null
        if (!word) return
        let cancelled = false
        getDefinition(word)
            .then((entry) => {
                if (cancelled) return
                const text = entry.definitions?.[0]
                if (text) {
                    wordOfYearDefinition = { text, wiktionaryLink: entry.wiktionaryLink }
                }
            })
            .catch(() => {})
        return () => {
            cancelled = true
        }
    })
    const hours = $derived(
        player
            ? player.hoursAreLocal
                ? player.hourHistogram
                : localHours(player.hourHistogram)
            : []
    )
    const profile = $derived(player ? playerProfile(hours) : null)

    let country = $state.raw<Place | null>(null)
    let city = $state.raw<Place | null>(null)
    let countryTrack: HTMLDivElement | undefined = $state()
    let cityTrack: HTMLDivElement | undefined = $state()

    const shownCountry = $derived(country ?? community.bestCountry)
    const shownCity = $derived(city ?? community.bestCity)
</script>

<Head title="Wrapped" />

{#snippet boardChart(
    dateKey: string,
    avaScore: number | null,
    averageScore: number
)}
    {@const mine = player?.featuredScores[dateKey] ?? null}
    <ScrollRevealChart
        score={mine?.score ?? null}
        avaScore={mine?.avaScore ?? avaScore}
        {averageScore}
    />
{/snippet}

{#snippet details(
    shown: Place,
    official: Place[],
    allRanked: Place[],
    noun: string,
    plural: string
)}
    {@const officialRank = official.findIndex(
        (place) => placeName(place) === placeName(shown)
    )}
    {@const allRank = allRanked.findIndex(
        (place) => placeName(place) === placeName(shown)
    )}
    <p>
        {#if officialRank >= 0}
            {placeName(shown)} is the {ordinal(officialRank + 1)} best {noun} at Boggle with over
            {BEST_MIN_PLAYERS} players, with {shown.games.toLocaleString()} games and
            {shown.players.toLocaleString()} players — beating {shown.averagePercentile}% of players
            on average.
        {:else if allRank >= 0}
            {placeName(shown)} ranks {ordinal(allRank + 1)} among all
            {allRanked.length.toLocaleString()} {plural} with over {SEARCH_MIN_GAMES} games, with
            {shown.games.toLocaleString()} games and {shown.players.toLocaleString()}
            {shown.players === 1 ? "player" : "players"} — beating {shown.averagePercentile}% of
            players on average.
        {:else}
            {placeName(shown)} has {shown.games.toLocaleString()}
            {shown.games === 1 ? "game" : "games"} and {shown.players.toLocaleString()}
            {shown.players === 1 ? "player" : "players"} — beating {shown.averagePercentile}% of
            players on average (not enough games to rank).
        {/if}
    </p>
{/snippet}

{#snippet avaDaysSection(withPlayer: boolean)}
    {#if withPlayer}
        <section>
            <p>
                If we looked at your worst day this year, it's only fair to look
                at my worst day:
            </p>
        </section>
    {:else}
        <ScrollTitle text="How did Ava do?" />
    {/if}

    <section>
        <h2>Ava's worst day</h2>
        <p>
            On {formatDay(ava.worstDay.dateKey)}, {ava.worstDay.beatPercentage}%
            of players beat my score.
        </p>
        <ScrollBoard size={ava.worstDay.size} letters={ava.worstDay.letters} />
        {@render boardChart(
            ava.worstDay.dateKey,
            ava.worstDay.avaScore,
            ava.worstDay.averageScore
        )}
    </section>

    <section>
        <p>What about my best day?</p>
    </section>

    <section>
        <h2>Ava's best day</h2>
        <p>
            On {formatDay(ava.bestDay.dateKey)}, only {ava.bestDay
                .beatPercentage}% of players beat my score.
        </p>
        <ScrollBoard size={ava.bestDay.size} letters={ava.bestDay.letters} />
        {@render boardChart(
            ava.bestDay.dateKey,
            ava.bestDay.avaScore,
            ava.bestDay.averageScore
        )}
    </section>
{/snippet}

{#snippet placesSection()}
    <div class="globe-track" bind:this={countryTrack}>
        <div class="globe-stage">
            <section>
                <div class="side-by-side">
                    <AsciiGlobe focus={shownCountry.at} track={countryTrack} />
                    <div>
                        {#if country}
                            {@render details(
                                country,
                                officialCountries,
                                rankedCountries,
                                "country",
                                "countries"
                            )}
                        {:else}
                            <p>
                                People played Boggle from {community.countries} different
                                countries!
                            </p>
                            <p>
                                The best country with over {BEST_MIN_PLAYERS} players was {placeName(
                                    community.bestCountry
                                )}. 加油新加坡! 🇸🇬
                            </p>
                        {/if}
                    </div>
                </div>
                <PlaceSearch
                    places={countries}
                    label="Find your country"
                    onchoose={(place) => (country = place)}
                />
            </section>
        </div>
    </div>

    <section>
        <h2>Best 10 countries at Boggle</h2>
        <p class="small">
            Countries with {BEST_MIN_PLAYERS}+ players and {BEST_MIN_GAMES}+ games.
        </p>
        <ScrollTable places={community.topCountries} title="Country" />
    </section>

    <div class="globe-track" bind:this={cityTrack}>
        <div class="globe-stage">
            <section>
                <div class="side-by-side">
                    <AsciiGlobe focus={shownCity.at} track={cityTrack} />
                    <div>
                        {#if city}
                            {@render details(
                                city,
                                officialCities,
                                rankedCities,
                                "city",
                                "cities"
                            )}
                        {:else}
                            <p>
                                Boggle was played from {community.cities} different cities!
                            </p>
                            <p>
                                The best city in the world with over {BEST_MIN_PLAYERS} players was
                                {placeName(community.bestCity)}.
                            </p>
                        {/if}
                    </div>
                </div>
                <PlaceSearch
                    places={cities ?? []}
                    label="Find your city"
                    loading={loadingCities}
                    onactivate={loadCities}
                    onchoose={(place) => (city = place)}
                />
            </section>
        </div>
    </div>

    <section>
        <h2>Best 10 cities at Boggle</h2>
        <p class="small">
            Cities with {BEST_MIN_PLAYERS}+ players and {BEST_MIN_GAMES}+ games.
        </p>
        <ScrollTable places={community.topCities} title="City" />
    </section>
{/snippet}

{#snippet wordsAndBoardsSection()}
    <section>
        <p>
            2026 was the year of the horse, but the most commonly played word
            was:
        </p>
    </section>

    <ScrollTitle
        text={community.mostFoundWord.word === "rat"
            ? "RAT 🐀"
            : community.mostFoundWord.word.toUpperCase()}
    />

    <section>
        <h2>Most common word by length</h2>
        <ScrollWordTable
            ranked={false}
            headers={["Letters", "Word", "Times found", "Days"]}
            rows={community.topCommonWords.map(({ word, count, days }) => [
                word.length,
                word,
                count.toLocaleString(),
                days,
            ])}
        />
    </section>

    <section>
        <p>
            The longest word ever played was {community.longestWordEver.word} ({community
                .longestWordEver.word.length} letters) on {formatDay(
                community.longestWordEver.dateKey
            )}, found {community.longestWordEver.count === 1
                ? "once"
                : `${community.longestWordEver.count.toLocaleString()} times`}.
        </p>
        <ScrollBoard {...community.longestWordEver} />
        {@render boardChart(
            community.longestWordEver.dateKey,
            community.longestWordEver.avaScore,
            community.longestWordEver.averageScore
        )}
    </section>

    <section>
        <h2>Top 10 longest words</h2>
        <ScrollWordTable
            headers={["Word", "Letters", "Date", "Found"]}
            rows={community.topLongestWords.map(({ word, dateKey, count }) => [
                word,
                word.length,
                formatDay(dateKey),
                count.toLocaleString(),
            ])}
        />
    </section>

    {#each [{ label: "easiest", board: community.bestBoard }, { label: "toughest", board: community.toughestBoard }] as { label, board }}
        <section>
            <p>
                The {label} board this year was {formatDay(board.dateKey)}, with
                an average of
                {Math.floor(board.averageScore)} points.
            </p>
            <ScrollBoard size={board.size} letters={board.letters} />
            {@render boardChart(
                board.dateKey,
                board.avaScore,
                board.averageScore
            )}
        </section>
    {/each}
{/snippet}

<div class="page" data-width="prose">
    <nav class="cluster">
        <a href="/" class="link">Return Home</a>
        <a href="/account" class="link"
            >{data.signedIn ? "Account" : "Sign in"}</a
        >
    </nav>

    <div class="wrapped">
        <TailLogo />

        <section>
            <p>
                Hi, this is Ava, thanks for playing Beat Me at Boggle this year!
                Since I started this game in April, there’s been over 170,000
                games and over {wordsInMillions}
                million words found. As of today, I’ve been beaten at Boggle
                {ava.timesBeaten.toLocaleString()} times!
            </p>

            <img
                src="/images/thankyou.webp"
                alt="Ava doing a loveheart with her hands"
                decoding="async"
                fetchpriority="high"
            />
        </section>

        {#if loadingPlayer}
            <section>
                <p>Loading your games…</p>
            </section>
        {:else if player}
            {@const bestTopPercent = Math.max(
                0.1,
                round(100 - player.bestGame.percentile)
            )}
            {@const worstBeatenBy = round(100 - player.worstGame.percentile)}
            {@const versus = player.versusAva}
            {@const hasRivalry =
                versus &&
                (versus.biggestWin ||
                    versus.closestLoss ||
                    versus.wordYouFindAvaMisses ||
                    versus.wordAvaFindsYouMiss)}

            <section>
                <p>
                    You’ve played {player.games} of those games of Boggle this year,
                    and you’ve managed to beat my score {player.versusAva!.wins} times.
                    {#if player.longestStreak.days > 1}
                        Your longest streak was {player.longestStreak.days} days, between {formatDay(
                            player.longestStreak.from
                        )}
                        and {formatDay(player.longestStreak.to)}.
                    {/if}
                </p>
                <p>Let’s see how you did.</p>
            </section>

            <section>
                <p>
                    Your best game of the year was on {formatDay(
                        player.bestGame.dateKey
                    )}, where you were in the top {bestTopPercent}% of players.
                    {#if player.bestGame.rareWords.length > 0}
                        You found rare words like {player.bestGame.rareWords.join(
                            ", "
                        )}.
                    {/if}
                </p>
                <ScrollBoard
                    size={player.bestGame.size}
                    letters={player.bestGame.letters}
                />
                <ScrollRevealChart
                    score={player.bestGame.score}
                    avaScore={player.bestGame.avaScore}
                    averageScore={player.bestGame.averageScore}
                />
            </section>

            {#if player.longestWord}
                <section>
                    <p>
                        The longest word you ever found was {player.longestWord.word.toUpperCase()},
                        at {player.longestWord.word.length} letters.
                    </p>
                    <ScrollBoard {...player.longestWord} />
                    <ScrollRevealChart
                        score={player.longestWord.score}
                        avaScore={player.longestWord.avaScore}
                        averageScore={player.longestWord.averageScore}
                    />
                </section>
            {/if}

            {#if player.rarestFind}
                <section>
                    <p>
                        Your rarest find was {player.rarestFind.word.toUpperCase()}
                        on {formatDay(player.rarestFind.dateKey)} — {player
                            .rarestFind.percentage < 0.1
                            ? "fewer than 0.1%"
                            : `only ${player.rarestFind.percentage}%`} of players
                        spotted it.
                    </p>
                    <ScrollBoard {...player.rarestFind} />
                    {#if player.rarestFind.score !== undefined && player.rarestFind.averageScore !== undefined}
                        <ScrollRevealChart
                            score={player.rarestFind.score}
                            avaScore={player.rarestFind.avaScore ?? null}
                            averageScore={player.rarestFind.averageScore}
                        />
                    {/if}
                </section>
            {/if}

            {#if wordOfYear}
                <section>
                    <p>Your word of the year was:</p>
                </section>

                <ScrollTitle
                    text={wordOfYear.word.toUpperCase()}
                    detail={wordOfYearDefinition?.text ?? null}
                />

                <section>
                    <p>
                        {wordOfYear.word.toUpperCase()} represents your year the best.
                        You spotted it on {formatDay(wordOfYear.dateKey)}. Only {wordOfYear.percentage}%
                        of players found it that day.
                    </p>
                    {#if wordOfYearDefinition}
                        <p class="small">
                            <a
                                class="link"
                                href={wordOfYearDefinition.wiktionaryLink}
                                >Wiktionary</a
                            >
                        </p>
                    {/if}
                </section>
            {/if}

            <ScrollTitle text="Now for the lowlights" />

            <section>
                <p>
                    Your worst game was on {formatDay(
                        player.worstGame.dateKey
                    )}, where
                    {worstBeatenBy} percent of players beat your score.
                </p>
                <ScrollBoard
                    size={player.worstGame.size}
                    letters={player.worstGame.letters}
                />
                <ScrollRevealChart
                    score={player.worstGame.score}
                    avaScore={player.worstGame.avaScore}
                    averageScore={player.worstGame.averageScore}
                />
            </section>

            {@render avaDaysSection(true)}

            {#if hasRivalry && versus}
                <section>
                    <h2>You vs. Ava</h2>

                    {#if versus.biggestWin}
                        <p>
                            Your biggest win was on {formatDay(
                                versus.biggestWin.dateKey
                            )}, where you smoked me {versus.biggestWin.score} to {versus
                                .biggestWin.avaScore}.
                        </p>
                    {/if}

                    {#if versus.closestLoss}
                        <p>
                            Your closest loss was on {formatDay(
                                versus.closestLoss.dateKey
                            )}, where I only beat you {versus.closestLoss
                                .avaScore} to {versus.closestLoss.score}.
                        </p>
                    {/if}
                    {#if versus.wordYouFindAvaMisses}
                        <p>
                            You consistently found {versus.wordYouFindAvaMisses.word.toUpperCase()}, when I often missed it.
                        </p>
                    {/if}
                    {#if versus.wordAvaFindsYouMiss}
                        <p>
                             But you often missed {versus.wordAvaFindsYouMiss.word.toUpperCase()}, which I consistently found.
                        </p>
                    {/if}
                </section>
            {/if}

            {#if profile}
                <section>
                    <p>According to when you played, your player profile is:</p>
                    <p class="title"><strong>{profile.label}</strong></p>
                    <p>{profile.description}</p>
                    <ScrollBars
                        values={hours}
                        label="games by hour"
                        axis={["12am", "6am", "12pm", "6pm", "12am"]}
                    />
                </section>
            {/if}

            <ScrollTitle text="How did other Bogglers do?" />

            {@render placesSection()}
            {@render wordsAndBoardsSection()}
        {:else}
            {@render placesSection()}
            {@render wordsAndBoardsSection()}
            {@render avaDaysSection(false)}
        {/if}

        {#if !loadingPlayer}
            <section>
                <h2>Games played</h2>
                <p>
                    For almost the first month there were less than 10 games a
                    day. It's been so cool to watch it grow to over 1000 games a
                    day.
                </p>

                <GrowthChart points={community.growth} />
            </section>

            {#if player}
                <SummaryCard {player} profileLabel={profile?.label ?? null} />
            {/if}

            {#if !data.signedIn}
                <section>
                    <p>
                        If you think there are some games missing, they may have been cleared (especially if you are on Safari!)  If you want to make sure all your games are saved for
                        next year, make sure to
                        <a class="link" href="/account">make an account</a
                        >!
                    </p>
                </section>
            {/if}

            <section>
                <p>
                    Thank you all so much for playing my little word game. I
                    really did play a game every day (aside from that one day I
                    was at a music festival and couldn't get reception, sorry!)
                </p>

                <p>
                    I even played while I was camping in the mountains. I hope
                    to play many more games of Boggle in 2027 in even more
                    exotic locales. See you then :)
                </p>

                <p>
                    And if you like Beat Me at Boggle, consider subscribing to
                    my <a
                        class="link"
                        href="https://www.patreon.com/cw/dinhvu">Patreon</a
                    >.
                </p>

                <img
                    src="/images/thankyou2.webp"
                    alt="Me on top of a mountain"
                    loading="lazy"
                    decoding="async"
                />
            </section>

            <section>
                <p>
                    Definitions from <a class="link" href="https://wiktionary.org">Wiktionary</a> via <a
                        class="link"
                        href="https://freedictionaryapi.com"
                        >FreeDictionaryAPI.com</a
                    >. Globe from
                    <a
                        class="link"
                        href="https://github.com/jcubic/ascii-globe"
                        >ascii-globe</a
                    >. Places from
                    <a class="link" href="https://www.geonames.org/"
                        >GeoNames</a
                    >
                </p>
            </section>
        {/if}
    </div>
</div>

<style>
    .page {
        --page-margin: 0;
    }

    nav {
        --cluster-justify: space-between;
        padding-block-start: var(--space-4);
    }

    .wrapped {
        position: relative;
        padding-block-end: 50vh;
    }

    section {
        position: relative;
        margin-block-start: 40vh;
        padding: var(--space-4);
        border: var(--border-width) solid var(--color-border);
        background-color: var(--color-surface);

        & > :global(p + p),
        & > :global(p + img),
        & > :global(h2 + *) {
            margin-block-start: var(--space-2);
        }
    }

    .title {
        text-align: center;
        font-size: var(--text-xl);
        line-height: 1.3;
        padding-block: var(--space-2);
    }

    .globe-track {
        margin-block-start: 20vh;

        &::after {
            content: "";
            display: block;
            block-size: 200vh;
        }
    }

    .globe-stage {
        position: sticky;
        inset-block-start: 0;
        min-block-size: 100vh;
        display: flex;
        align-items: center;
        padding-block: var(--space-4);

        & > section {
            inline-size: 100%;
            margin-block-start: 0;
        }
    }

    .side-by-side {
        display: grid;
        gap: var(--space-4);
        align-items: center;

        @media (width >= 40rem) {
            grid-template-columns: 3fr 2fr;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .globe-track {
            margin-block-start: 40vh;

            &::after {
                block-size: 0;
            }
        }

        .globe-stage {
            position: static;
            min-block-size: auto;
            padding-block: 0;
        }
    }
</style>
