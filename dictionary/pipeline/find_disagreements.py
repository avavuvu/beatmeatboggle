# /// script
# requires-python = ">=3.13"
# dependencies = ["typesafe-sdk==0.7.6", "numpy>=2", "scikit-learn>=1.6", "wordfreq==3.1.1"]
# ///

import numpy
from ask_jev import ANSWERS_PATH, REVEAL
from build import load_edits, load_plays
from evidence import collect_evidence
from score import create_model, list_features
from tables import CHOICES, EVIDENCE_PATH, ROOT, WORD_LIST_PATH, read_table, write_table

DISAGREEMENTS_PATH = ROOT / "build" / "disagreements.tsv"
CONFIDENCE = 0.8
ZIPF, IS_CLEAN, FILMS, LOWERCASE_SHARE = 0, 3, 11, 13


def list_frequency_features(words):
    added, removed = load_edits()
    evidence = collect_evidence(set(added) | set(removed), load_plays())
    vocabulary = {word for word, entry in evidence.items() if entry["core_flag"] is not None or entry["is_in_enable"]}
    clean_core = {word for word, entry in evidence.items() if entry["core_flag"] == ""}
    features = [list_features(evidence[word], evidence, vocabulary, clean_core) for word in words]
    return numpy.array(features, dtype=float)[:, [ZIPF, IS_CLEAN, FILMS, LOWERCASE_SHARE]]


def load_chosen_tiers(reviewed):
    labelled = {row["word"]: row["label"] for row in read_table(CHOICES / "labels.tsv")}
    tiers = {word: "target" if label == "play" else "bonus" for word, label in labelled.items() if label in ("play", "bonus")}
    added, _ = load_edits()
    return tiers | {word: added[word]["tier"] for word in reviewed if word in added}


def main():
    answers = {row["word"]: [float(row[name]) for name in REVEAL] for row in read_table(ANSWERS_PATH)}
    tiers = {row["word"]: row for row in read_table(WORD_LIST_PATH)}
    reviewed = {row["word"] for row in read_table(CHOICES / "reviewed.tsv")}
    forms = {row["word"] for row in read_table(EVIDENCE_PATH) if row["base"]}
    words = sorted(word for word in answers if word in tiers and word not in forms)
    features = numpy.hstack([list_frequency_features(words), numpy.array([answers[word] for word in words])])
    positions = {word: index for index, word in enumerate(words)}

    chosen = {word: tier for word, tier in load_chosen_tiers(reviewed).items() if word in positions}
    labels = numpy.array([tier == "target" for tier in chosen.values()], dtype=int)
    model = create_model().fit(features[[positions[word] for word in chosen]], labels)
    probabilities = model.predict_proba(features)[:, 1]

    settled = reviewed | set(chosen)
    rows = []
    for word, probability in zip(words, probabilities):
        is_known = answers[word][0] + answers[word][1] >= 0.5
        is_sure = probability >= CONFIDENCE if is_known else probability <= 1 - CONFIDENCE
        suggestion = "" if not is_sure else "target" if is_known else "bonus"
        tier = tiers[word]["tier"]
        if not suggestion or suggestion == tier or word in settled or tiers[word]["tag"] == "swear":
            continue
        rows.append({"word": word, "tier": tier, "suggestion": suggestion, "target": f"{probability:.3f}"})
    rows.sort(key=lambda row: (-abs(float(row["target"]) - 0.5), row["word"]))
    write_table(DISAGREEMENTS_PATH, ["word", "tier", "suggestion", "target"], rows)

    print(f"Learned from {len(chosen)} choices, checked {len(words):,} words.")
    for suggestion in ("target", "bonus"):
        print(f"{sum(row['suggestion'] == suggestion for row in rows):,} should perhaps be {suggestion}")


if __name__ == "__main__":
    main()
