# Ava's word list

Open source scored word list used by Beat Me at Boggle. Words are either `target`, for common words; or `bonus`, for technical jargon, old words, dated forms, and obscure words. Made up of [12dicts](http://wordlist.aspell.net/12dicts/), [ENABLE](https://github.com/dolph/dictionary), the [Collaborative Word List](https://github.com/Crossword-Nexus/collaborative-word-list), [wordfreq](https://github.com/rspeer/wordfreq), and [SUBTLEX-US](https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexus), as well as a hand picked selection of everyday, regional and new words the sources miss.

It also lists how often Beat Me at Boggle players were shown each word (`seen`) and found it (`found`). These numbers never decide which words get in, or their tier.

## Pipeline

```
   DOWNLOADED                 RECORDED BY US

 sources.tsv                past games
 links, checksums                |
      |                       plays.py
   fetch.py                      |
      |                      plays.tsv
 12dicts                     times seen
 ENABLE                      and found
 Collaborative Word List         |
 SUBTLEX-US                      |
 wordfreq                        |
      |                          |
      +------------+-------------+
                   |
              evidence.py
      facts about each candidate word
                   |
                   |<------------- score.py <--- labels.tsv
                   |            familiarity      550 words
                   |            score, 0-100     labelled by hand
                   |
               rules.py
         is it in? target or bonus?
                   |
                   |<------------- add.tsv <-----------+
                   |            remove.tsv             |
               build.py         choices made by hand   |
                   |                                   |
         dinhvu_wordlist.tsv ------------------> rerank.py
                   |                          change words by hand
      +------------+-------------+
      |                          |
   Boggle                     puzzle
   target + bonus             target / bonus
```

| Folder | Contents |
| --- | --- |
| `choices/` | choices made by hand: `add.tsv`, `remove.tsv`, `reviewed.tsv` (words already checked) and `labels.tsv` |
| `data/` | `sources.tsv`, `plays.tsv` and `jev_score.tsv` |
| `pipeline/` | the scripts |

## Run it

```sh
uv run dictionary/pipeline/fetch.py
```
Fetch data from sources.

```sh
uv run dictionary/pipeline/build.py
```
Create a current build.

```sh
uv run dictionary/pipeline/rerank.py
```
TUI for manually changing words.

`plays.py` needs private play data, so it only runs for the maintainer.

## How words are selected

All words in 12dicts' 3of6game are included (some as bonus, some as target), with slurs and a few names, abbreviations and obscure words removed. Swear words are kept, tagged `swear`, and are always `bonus`.

A word is also selected if it is in the ENABLE word list, its crossword score in the Collaborative Word List is 30 or more (60 for words of 4-5 letters), and one of these is true:
   - it is a form of a 12dicts word (`ashing` from `ash`)
   - it is a compound of two common words
   - it is used in films (SUBTLEX) or has a high enough frequency
   - it has 5 or more letters, a crossword score of 50 or more and some written use

Words that are usually capitalised are not selected this way.

This has a bias towards compound words and long obscure words. This decision was made because those can be very fun to find, and disappointing when rejected. This word list is made for games like Boggle, and is biased as such.

### Manual changes
`add.tsv` and `remove.tsv` are manual choices, which override all of these rules.

### `bonus` vs `target`
A word is a `target` when both of the conditions below are true:

- its logistic regression score (0-100, trained on 550 words labelled by hand) is 80 or more
- its Zipf frequency is 2.3 or more

Anything else is `bonus`.

A plural or verb form (`rugs`, `jogging`) will be marked the same as its root. There are three exceptions, where the form is judged on its own:

- the root is `bonus` by rule and not by a choice in `add.tsv`
- the form is much more common than its root (`politics` and `politic`)
- the form is doubtful: 12dicts marks it as unusual or does not have it, and its score is under 50

Contractions without an apostrophe (`theres`) are `bonus`, unless they are in 12dicts.

## Changing a word

The quickest way is the rerank tool. It shows words one after another, saves each choice as you press a key, and rebuilds the list when you quit.

```sh
uv run dictionary/pipeline/rerank.py
```

### Finding missing words

```sh
uv run dictionary/pipeline/find_missing.py
```
Look for common words that are not in the list, then open the rerank tool and press `7` to go through them. The words come from the Collaborative Word List. Wiktionary's list of page titles is only used to leave out names. Nothing is added until you choose it: `t` or `b` adds a word, `x` removes it, and `space` leaves it out. Press `f` first to include its plural and verb forms.

Run it again after updating the Collaborative Word List in `data/sources.tsv`.

### Getting a second opinion

```sh
uv run dictionary/pipeline/find_disagreements.py
```
Look for words that may be in the wrong tier, then open the rerank tool and press `6` to go through them. It compares the list with `data/jev_score.tsv`, where [Jev](https://docs.typesafe.ai), an AI classifier, guessed how a player would react to seeing each word. This only suggests words to check. It never changes the list by itself.

`ask_jev.py` asks about any new words. It needs a TypeSafe API key in `TYPESAFE_API_KEY`, and costs money to run.

### Editing by hand

You can also edit these files in `choices/` by hand, then run `build.py`. Columns are separated by tabs, and a word can only be in one of the two files.

| File | Columns | Allowed values |
| --- | --- | --- |
| `add.tsv` | `word`, `tier`, `tag` | `tier`: `target` or `bonus`. `tag`: empty, `swear`, `name` or `australian` |
| `remove.tsv` | `word`, `reason` | `reason`: `name` (including brands), `abbreviation`, `foreign`, `obscure` or `slur` |

## Known limits

- `region` comes from spelling patterns (`colour` / `color`) and the `australian` tag. It misses irregular pairs and most Australian words.
- Both spellings of a well-known regional pair can be targets. Puzzle design should avoid boards that need them.

## Credits

12dicts and ENABLE (Alan Beale and others), Collaborative Word List (Crossword Nexus, MIT), wordfreq (Robyn Speer, CC BY-SA 4.0), SUBTLEX-US (Brysbaert and New, 2009). See `data/sources.tsv`.

## License

Ava's word list is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). You can use, change and share it, including commercially, if you credit it and share your changed version under the same license. The full text is in `LICENSE`.
