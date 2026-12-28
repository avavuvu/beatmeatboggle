import math
import re

from tables import SOURCES
from wordfreq import zipf_frequency

MINIMUM_LENGTH = 3
MINIMUM_ROOT_LENGTH = 3

SUFFIXES = [
    ("s", ""), ("es", ""), ("ies", "y"),
    ("ed", ""), ("ed", "e"), ("ied", "y"),
    ("ing", ""), ("ing", "e"),
    ("er", ""), ("er", "e"), ("ier", "y"),
    ("ers", ""), ("ers", "e"), ("iers", "y"),
    ("est", ""), ("est", "e"), ("iest", "y"),
    ("ly", ""), ("ly", "le"), ("ily", "y"),
    ("ness", ""), ("iness", "y"), ("nesses", ""), ("inesses", "y"),
    ("y", ""), ("y", "e"),
    ("less", ""), ("like", ""), ("able", ""), ("able", "e"),
    ("ish", ""), ("ism", ""), ("ist", ""), ("ists", ""),
]
DOUBLING_SUFFIXES = {"ed", "ing", "er", "ers", "est", "y", "able", "ish"}
PREFIXES = [
    "un", "re", "non", "over", "under", "out", "mis", "pre", "anti", "super", "sub", "dis",
    "inter", "mini", "mega", "multi", "de", "semi", "counter", "fore", "up", "down", "mid",
]
SCORE_PREFIXES = PREFIXES + [
    "trans", "micro", "macro", "cyber", "auto", "half", "mono", "nano", "pro", "neo", "bio", "eco", "geo", "co", "be",
]
FUNCTION_WORDS = set(
    "the and for are but not you all can had her was one our out has his how its may now own too two "
    "who why with that this from have they what when will more some than then them into just over also "
    "even most such only very here ever".split()
)


def read_lines(name):
    return (SOURCES / name).read_text(encoding="utf-8", errors="replace").splitlines()


def load_core():
    flags = {}
    for line in read_lines("3of6game.txt"):
        entry = line.strip().lower()
        word = re.sub(r"[^a-z]+", "", entry)
        if len(word) >= MINIMUM_LENGTH and flags.get(word) != "":
            flags[word] = "" if entry[-1].isalpha() else entry[-1]
    return flags


def load_enable():
    return {line.strip() for line in read_lines("enable1.txt") if len(line.strip()) >= MINIMUM_LENGTH}


def load_crossword_scores():
    scores = {}
    for line in read_lines("xwordlist.dict"):
        entry, _, score = line.strip().partition(";")
        word = entry.lower()
        if re.fullmatch(r"[a-z]{3,}", word) and score.isdigit():
            scores[word] = int(score)
    return scores


def load_films():
    lines = read_lines("subtlex_us.txt")
    header = lines[0].split("\t")
    columns = [header.index(name) for name in ("FREQcount", "FREQlow", "CDcount", "Cdlow")]
    films = {}
    for line in lines[1:]:
        fields = line.split("\t")
        word = fields[0].strip().lower()
        if not word.isalpha():
            continue
        count, lowercase_count, film_count, lowercase_film_count = [int(fields[column]) for column in columns]
        previous = films.get(word, (0, 0, 0, 0))
        films[word] = (
            previous[0] + count,
            previous[1] + lowercase_count,
            max(previous[2], film_count),
            max(previous[3], lowercase_film_count),
        )
    return films


def list_roots(word):
    roots = []
    for suffix, ending in SUFFIXES:
        if not word.endswith(suffix) or (suffix == "s" and word.endswith("ss")):
            continue
        root = word[: -len(suffix)] + ending
        if len(root) >= MINIMUM_ROOT_LENGTH:
            roots.append(root)
        is_doubled = len(root) >= 4 and root[-1] == root[-2]
        if ending == "" and suffix in DOUBLING_SUFFIXES and is_doubled:
            roots.append(root[:-1])
    return roots


def list_unprefixed(word, prefixes=PREFIXES):
    return [word[len(prefix):] for prefix in prefixes if word.startswith(prefix) and len(word) - len(prefix) >= 4]


def find_relatives(words, core, zipf):
    relatives = {}
    for word in words:
        candidates = [root for root in list_roots(word) + list_unprefixed(word) if root in core and root != word]
        if candidates:
            relatives[word] = max(candidates, key=lambda candidate: (zipf[candidate], candidate))
    for word in sorted(core):
        for root in list_roots(word):
            if root in words and root not in core and len(root) >= 4:
                relatives.setdefault(root, word)
    return relatives


def find_compound(word, core, zipf):
    best = (0.0, "")
    if len(word) < 7:
        return best
    for index in range(3, len(word) - 2):
        first, second = word[:index], word[index:]
        if max(len(first), len(second)) >= 4 and first in core and second in core:
            best = max(best, (min(zipf[first], zipf[second]), f"{first} + {second}"))
    return best


def is_name_like(films, word):
    count, lowercase_count, film_count, _ = films.get(word, (0, 0, 0, 0))
    return film_count >= 5 and lowercase_count / count < 0.15


def collect_evidence(edited_words, plays):
    core = load_core()
    enable = load_enable()
    crossword = load_crossword_scores()
    films = load_films()
    trusted = set(core) | enable | edited_words | set(plays)
    zipf = {word: zipf_frequency(word, "en") for word in trusted | set(crossword)}
    words = trusted | {word for word in crossword if zipf[word] > 0 or word in films}
    relatives = find_relatives(words, set(core), zipf)
    evidence = {}
    for word in sorted(words):
        compound_zipf, compound = find_compound(word, core, zipf)
        evidence[word] = {
            "word": word,
            "core_flag": core.get(word),
            "is_in_enable": word in enable,
            "crossword": crossword.get(word, 0),
            "zipf": zipf[word],
            "films": films.get(word, (0, 0, 0, 0))[3],
            "film_record": films.get(word),
            "is_name_like": is_name_like(films, word),
            "relative": relatives.get(word, ""),
            "relative_zipf": zipf.get(relatives.get(word, ""), 0.0),
            "compound": compound,
            "compound_zipf": compound_zipf,
            "found": plays.get(word, {}).get("found", 0),
            "seen": plays.get(word, {}).get("seen", 0),
        }
    return evidence


def get_log_films(record):
    return math.log10(record[3] + 1) if record else 0.0
