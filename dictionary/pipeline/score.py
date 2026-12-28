import numpy
from evidence import FUNCTION_WORDS, SCORE_PREFIXES, get_log_films, list_roots, list_unprefixed
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import RepeatedStratifiedKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from tables import CHOICES, read_table

MINIMUM_SCORED_LENGTH = 3
INFLECTIONS = ("s", "es", "ies", "ed", "ied", "ing")
DERIVATIONS = ("er", "ers", "ier", "est", "iest", "ly", "ily", "ness", "iness")


def list_inflection_roots(word, vocabulary):
    is_inflected = word.endswith(INFLECTIONS)
    is_derived = word.endswith(DERIVATIONS)
    if not is_inflected and not is_derived:
        return []
    minimum = 3 if is_inflected else 4
    roots = [root for root in list_roots(word) if len(root) >= minimum]
    return [root for root in roots if root in vocabulary and root != word and root not in FUNCTION_WORDS]


def get_inflection(word, vocabulary):
    if word.endswith("ing"):
        return "ing"
    if word.endswith("ed"):
        return "ed"
    if word.endswith(("ness", "ly", "est", "ers", "er")):
        return "other"
    is_plural = (
        (word.endswith("s") and not word.endswith("ss") and word[:-1] in vocabulary)
        or (word.endswith("es") and word[:-2] in vocabulary)
        or (word.endswith("ies") and word[:-3] + "y" in vocabulary)
    )
    return "plural" if is_plural else "base"


def list_features(entry, evidence, vocabulary, clean_core):
    word = entry["word"]
    flag = entry["core_flag"]
    record = entry["film_record"]
    log_films = get_log_films(record)
    roots = list_inflection_roots(word, vocabulary)
    root_zipf = max([evidence[root]["zipf"] for root in roots], default=0.0)
    root_films = max([get_log_films(evidence[root]["film_record"]) for root in roots], default=0.0)
    prefixed_zipf = max(
        [evidence[root]["zipf"] for root in list_unprefixed(word, SCORE_PREFIXES) if root in clean_core], default=0.0
    )
    compound_zipf = entry["compound_zipf"] if entry["compound_zipf"] >= 3.0 else 0.0
    lowercase_ratio = record[1] / record[0] if record else 0.5
    inflection = get_inflection(word, vocabulary)
    return [
        entry["zipf"],
        entry["zipf"] == 0,
        max(0.0, root_zipf - entry["zipf"]),
        flag == "",
        flag == "$",
        flag in ("+", "^"),
        flag == "&",
        flag == "!",
        inflection == "plural",
        inflection not in ("base", "plural"),
        sum(letter in "jqxz" for letter in word),
        log_films,
        max(0.0, root_films - log_films),
        lowercase_ratio,
        bool(record) and record[2] >= 9 and lowercase_ratio < 0.2,
        bool(record),
        max(prefixed_zipf, compound_zipf),
    ]


def create_model():
    return make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))


def measure_model(features, labels):
    aucs = []
    accuracies = []
    folds = RepeatedStratifiedKFold(n_splits=5, n_repeats=10, random_state=42)
    for train, test in folds.split(features, labels):
        probabilities = create_model().fit(features[train], labels[train]).predict_proba(features[test])[:, 1]
        aucs.append(roc_auc_score(labels[test], probabilities))
        accuracies.append(accuracy_score(labels[test], probabilities >= 0.5))
    return {"auc": float(numpy.mean(aucs)), "accuracy": float(numpy.mean(accuracies)), "labels": len(labels)}


def score_words(evidence):
    vocabulary = {word for word, entry in evidence.items() if entry["core_flag"] is not None or entry["is_in_enable"]}
    clean_core = {word for word, entry in evidence.items() if entry["core_flag"] == ""}
    words = [word for word in evidence if len(word) >= MINIMUM_SCORED_LENGTH]
    rows = [list_features(evidence[word], evidence, vocabulary, clean_core) for word in words]
    features = numpy.array(rows, dtype=float)
    positions = {word: index for index, word in enumerate(words)}
    labelled = [row for row in read_table(CHOICES / "labels.tsv") if row["label"] and row["word"] in positions]
    training = features[[positions[row["word"]] for row in labelled]]
    labels = numpy.array([row["label"] == "play" for row in labelled], dtype=int)
    quality = measure_model(training, labels)
    probabilities = create_model().fit(training, labels).predict_proba(features)[:, 1]
    scores = {word: int(round(probability * 100)) for word, probability in zip(words, probabilities)}
    return scores, quality
