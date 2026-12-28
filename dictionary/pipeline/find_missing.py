# /// script
# requires-python = ">=3.13"
# ///

import gzip
import re
import urllib.request

from choices import find_base
from rules import CONTRACTIONS
from tables import CHOICES, EVIDENCE_PATH, ROOT, read_table

TITLES_URL = "https://dumps.wikimedia.org/enwiktionary/latest/enwiktionary-latest-all-titles-in-ns0.gz"
MISSING_PATH = ROOT / "build" / "missing.txt"
MINIMUM_CROSSWORD = 50
MINIMUM_ZIPF = 2.6


def fetch_titles():
    request = urllib.request.Request(TITLES_URL, headers={"User-Agent": "wordlist-rerank/1.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        lines = gzip.decompress(response.read()).decode("utf-8").splitlines()
    return {line for line in lines if re.fullmatch(r"[A-Za-z]{3,}", line)}


def is_lowercase_only(word, titles):
    return word in titles and word.capitalize() not in titles and word.upper() not in titles


def is_candidate(row):
    is_common = int(row["crossword"]) >= MINIMUM_CROSSWORD and float(row["zipf"]) >= MINIMUM_ZIPF
    return is_common and row["is_accepted"] == "no" and row["is_name_like"] == "no" and row["word"] not in CONTRACTIONS


def find_missing(evidence, titles, decided):
    frequencies = {
        word: float(row["zipf"])
        for word, row in evidence.items()
        if word not in decided and is_candidate(row) and is_lowercase_only(word, titles)
    }
    roots = [word for word in frequencies if not find_base(word, frequencies)]
    return sorted(roots, key=lambda word: (-frequencies[word], word))


def main():
    evidence = {row["word"]: row for row in read_table(EVIDENCE_PATH)}
    decided = {row["word"] for name in ("add.tsv", "remove.tsv", "reviewed.tsv") for row in read_table(CHOICES / name)}
    missing = find_missing(evidence, fetch_titles(), decided)
    MISSING_PATH.write_text("\n".join(missing) + "\n", encoding="utf-8")
    print(f"{len(missing)} words to look at. Open rerank.py and press 7.")


if __name__ == "__main__":
    main()
