<script>
    import Head from "@/styling/Head.svelte"
    import TextBlock from "@/styling/TextBlock.svelte"
</script>

<Head
    title="About the Dictionary"
    description="What counts as a word? How the dictionary is defined for Beat Me at Boggle"
/>

<TextBlock title="About the Dictionary">
    <p>
        The English language is constantly evolving, and as such, defining what
        counts as a word is like shooting a moving target. Unfortunately, it is
        also a requirement for <i>Beat Me at Boggle</i>.
    </p>

    <p>
        The first version of <i>BM@B</i> used the Scrabble dictionary. If you've
        ever played a game of Scrabble with me, you will know that there are
        issues with the Scrabble dictionary. My friend Ria hates playing against
        me because I will -- without shame -- play
        <i
            ><a href="/checker/qis?scrabble">QIS</a>,
            <a href="/checker/qat?scrabble">QAT</a>,
            <a href="/checker/za?scrabble">ZA</a>,
            <a href="/checker/oe?scrabble">OE</a>, and
            <a href="/checker/zetas?scrabble">ZETAS</a></i
        >. The Scrabble dictionary is just a bit too liberal with what it counts
        as a word. I found that people would just try random plausible
        combinations of letters, and more often than not, the generous Scrabble
        dictionary would count them.
    </p>

    <p>
        To remedy this, I found an alternate dictionary. The <a
            href="https://wordlist.aspell.net/12dicts/"
            >12dicts international word game list</a
        >
        is a dictionary specifically formulated for word games. It's quite a
        good list, but it suffers from being a bit too conservative with what it
        counts as a word. <i>HIREE, CHINO, DURIAN, OLOGIES, LIGHTBULB</i> are nowhere
        to be found. Hardly words that you say every day, but I think you'd be disappointed
        if you tried one of these words and it was rejected.
    </p>

    <p>
        My solution has been combining the 12dicts list with four more word lists, <a href="https://github.com/dolph/dictionary">ENABLE</a>, the <a href="https://github.com/Crossword-Nexus/collaborative-word-list">Collaborative Word List</a>, <a href="https://github.com/rspeer/wordfreq">wordfreq</a>, and <a href="https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexus">SUBTLEX-US</a>. How this is done is quite complicated, but if you're curious, you can view the code on my <a href="https://github.com/avavuvu/beatmeatboggle">GitHub</a>. The final step was manually adding neologisms <i>(MEETUP, MOG)</i>, recently imported foreign words <i>(BAO, BENTO)</i>, regionalisms <i>(WALLAROO, COOEE)</i> and everything else that slipped through the cracks <i> (DUMPSTER, LONGSHOT)</i>.
    </p>
</TextBlock>
