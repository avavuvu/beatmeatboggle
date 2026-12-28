# /// script
# requires-python = ">=3.13"
# dependencies = ["numpy>=2", "scikit-learn>=1.6", "wordfreq==3.1.1"]
# ///

import json

from choices import find_base
from evidence import collect_evidence
from rules import choose_family_tier, explain_entry, find_regions
from score import score_words
from tables import CHOICES, DATA, EVIDENCE_PATH, ROOT, WORD_LIST_PATH, read_table, write_table

COLUMNS = ["word", "tier", "region", "tag", "score", "zipf", "found", "seen", "source"]
EVIDENCE_COLUMNS = [
    "word", "is_accepted", "source", "rule_tier", "tier", "score", "zipf", "base", "crossword", "films", "is_in_enable", "is_name_like",
    "relative", "found", "seen",
]
TIERS = {"target", "bonus"}
TAGS = {"", "swear", "name", "australian"}
REASONS = {"name", "abbreviation", "foreign", "obscure", "slur"}


def load_words(name, allowed_values):
    words = {}
    for row in read_table(CHOICES / name):
        word = row["word"]
        if word in words:
            raise ValueError(f"{name}: {word} is listed twice")
        for column, values in allowed_values.items():
            if row[column] not in values:
                raise ValueError(f"{name}: {word} has an unknown {column}: {row[column]}")
        words[word] = row
    return words


def load_edits():
    added = load_words("add.tsv", {"tier": TIERS, "tag": TAGS})
    removed = load_words("remove.tsv", {"reason": REASONS})
    shared = sorted(set(added) & set(removed))
    if shared:
        raise ValueError(f"in both add.tsv and remove.tsv: {', '.join(shared)}")
    return added, removed


def load_plays():
    return {
        row["word"]: {"seen": int(row["seen"]), "found": int(row["found"])} for row in read_table(DATA / "plays.tsv")
    }


def build_words(evidence, added, removed):
    accepted = {}
    for word, entry in evidence.items():
        source = explain_entry(entry)
        if word in removed:
            continue
        if word in added:
            accepted[word] = (added[word]["tier"], added[word]["tag"], source or "added")
        elif source:
            accepted[word] = (choose_family_tier(entry, evidence, added), "", source)
    regions = find_regions(set(accepted))
    rows = []
    for word, (tier, tag, source) in accepted.items():
        entry = evidence[word]
        rows.append(
            {
                "word": word,
                "tier": tier,
                "region": "australian" if tag == "australian" else regions.get(word, "all"),
                "tag": "" if tag == "australian" else tag,
                "score": entry["score"],
                "zipf": f"{entry['zipf']:.2f}",
                "found": entry["found"] if entry["seen"] else "",
                "seen": entry["seen"] or "",
                "source": source,
            }
        )
    return rows


def link_forms(evidence, edited_words):
    roots = {
        word: entry["zipf"]
        for word, entry in evidence.items()
        if entry["core_flag"] is not None or word in edited_words or explain_entry(entry)
    }
    for word, entry in evidence.items():
        entry["base"] = find_base(word, roots)


def list_evidence_rows(evidence, rows, added):
    built = {row["word"]: row for row in rows}
    for word, entry in evidence.items():
        row = built.get(word, {})
        yield entry | {
            "is_accepted": "yes" if row else "no",
            "source": row.get("source", ""),
            "rule_tier": choose_family_tier(entry, evidence, added) if explain_entry(entry) else "",
            "tier": row.get("tier", ""),
            "score": entry["score"],
            "is_in_enable": "yes" if entry["is_in_enable"] else "no",
            "is_name_like": "yes" if entry["is_name_like"] else "no",
        }


def main():
    added, removed = load_edits()
    evidence = collect_evidence(set(added) | set(removed), load_plays())
    scores, quality = score_words(evidence)
    for word, entry in evidence.items():
        entry["score"] = scores[word]
    link_forms(evidence, set(added) | set(removed))
    rows = build_words(evidence, added, removed)
    write_table(WORD_LIST_PATH, COLUMNS, rows)
    write_table(EVIDENCE_PATH, EVIDENCE_COLUMNS, list_evidence_rows(evidence, rows, added))
    (ROOT / "build" / "score.json").write_text(json.dumps(quality, indent=4) + "\n", encoding="utf-8")
    targets = sum(row["tier"] == "target" for row in rows)
    print(f"{len(rows)} words: {targets} target, {len(rows) - targets} bonus")
    print(f"score: {quality['auc']:.3f} AUC, {quality['accuracy']:.1%} accuracy on {quality['labels']} labels")


if __name__ == "__main__":
    main()
