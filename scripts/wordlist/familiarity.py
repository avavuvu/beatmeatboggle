# /// script
# requires-python = ">=3.13"
# dependencies = [
#     "numpy>=2",
#     "pandas>=2.2",
#     "scikit-learn>=1.6",
#     "scipy>=1.14",
#     "psycopg[binary]>=3.2",
# ]
# ///

"""
Two-stage word familiarity & Puzzle-tier evaluator using:
  - Real daily play data (Stage 1 geometry de-biasing -> empirical word familiarity)
  - Dictionary + frequency + SUBTLEX-US + compound/prefix features (Stage 2)
  - Direct evaluation against your human-labeled scripts/wordlist/test_set.tsv

Usage:
    uv run scripts/wordlist/familiarity.py [--refresh] [--cutoff 3] [--delta -0.25]
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import minimize_scalar
from scipy.special import expit
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier, export_text

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
STATIC = ROOT / "static"
SOURCES = HERE / "sources"
OUT_DIR = HERE.parent / "data" / "wordlist_review"
CACHE_PATH = OUT_DIR / "play_word_counts.json"
TEST_SET_PATH = HERE / "test_set.tsv"
OUT_DIR.mkdir(parents=True, exist_ok=True)

MIN_LENGTH = 4


# ---------------------------------------------------------------------------
# 1. Data loading & Postgres cache
# ---------------------------------------------------------------------------

def load_env_fallback() -> None:
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def load_play_data(refresh: bool, min_players: int) -> dict:
    if not refresh and CACHE_PATH.exists():
        cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        print(f"loaded cached play counts ({len(cache['boards'])} boards, fetched {cache['fetchedAt']})")
        return cache

    load_env_fallback()
    url = (
        os.environ.get("READONLY_DATABASE_URL")
        or os.environ.get("WRAPPED_DATABASE_URL")
        or os.environ.get("NETLIFY_DATABASE_URL")
    )
    if not url:
        raise RuntimeError(f"No DB URL in env and no cache at {CACHE_PATH}")

    import psycopg

    print("querying aggregated daily play counts from Postgres...")
    with psycopg.connect(url) as conn, conn.cursor() as cur:
        cur.execute("select date_key, size, letters, time, seed_word from boards order by date_key")
        board_rows = cur.fetchall()

        cur.execute("""
            with dedup as (
                select distinct on (date_key, coalesce(player_id, id::text))
                    date_key
                from player_words
                where mode = 'daily'
                order by date_key, coalesce(player_id, id::text), created_at, id
            )
            select date_key, count(*)::int as players from dedup group by date_key
        """)
        players_by_date = {str(d): int(n) for d, n in cur.fetchall()}

        cur.execute(
            """
            with dedup as (
                select distinct on (date_key, coalesce(player_id, id::text))
                    date_key, words
                from player_words
                where mode = 'daily'
                order by date_key, coalesce(player_id, id::text), created_at, id
            )
            select d.date_key, lower(w.word) as word, count(*)::int as found
            from dedup d
            cross join lateral jsonb_array_elements_text(d.words) as w(word)
            where length(w.word) >= %s
            group by d.date_key, lower(w.word)
            """,
            (MIN_LENGTH,),
        )
        word_rows = cur.fetchall()

    boards = []
    for date_key, size, letters, time_sec, seed_word in board_rows:
        players = players_by_date.get(str(date_key), 0)
        if players < min_players:
            continue
        boards.append(
            {
                "dateKey": str(date_key),
                "size": int(size),
                "letters": list(letters),
                "time": int(time_sec),
                "seedWord": seed_word.lower() if seed_word else None,
                "players": players,
            }
        )

    valid_dates = {b["dateKey"] for b in boards}
    counts: dict[str, dict[str, int]] = defaultdict(dict)
    for date_key, word, found in word_rows:
        dk = str(date_key)
        if dk in valid_dates:
            counts[dk][str(word)] = int(found)

    cache = {
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "boards": boards,
        "counts": dict(counts),
    }
    CACHE_PATH.write_text(json.dumps(cache), encoding="utf-8")
    print(f"cached {len(boards)} boards to {CACHE_PATH}")
    return cache


# ---------------------------------------------------------------------------
# 2. Dictionary, sources, SUBTLEX-US, and board geometry solver
# ---------------------------------------------------------------------------

def load_subtlex() -> dict[str, tuple[float, float, float]]:
    """Return {lower_word: (log10_cdlow, low_ratio, lg10_cd)} from SUBTLEX-US."""
    path = SOURCES / "subtlex_us.txt"
    if not path.exists():
        print(f"warning: {path} not found; SUBTLEX features will be 0")
        return {}

    agg: dict[str, list[int]] = {}  # [freq_total, freq_low, cd_total, cd_low]
    with path.open(encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter="\t")
        for row in reader:
            w = row["Word"].strip().lower()
            if not w.isalpha():
                continue
            ft = int(row["FREQcount"])
            fl = int(row["FREQlow"])
            ct = int(row["CDcount"])
            cl = int(row["Cdlow"])
            prev = agg.get(w)
            if prev is None:
                agg[w] = [ft, fl, ct, cl]
            else:
                prev[0] += ft
                prev[1] += fl
                prev[2] = max(prev[2], ct)
                prev[3] = max(prev[3], cl)

    out: dict[str, tuple[float, float, float]] = {}
    for w, (ft, fl, ct, cl) in agg.items():
        low_ratio = fl / ft if ft > 0 else 0.0
        out[w] = (math.log10(cl + 1), low_ratio, math.log10(ct + 1))
    return out


def load_dictionary():
    words = [
        line.strip().lower()
        for line in (STATIC / "wordList.txt").read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    word_set = set(words)

    zipf: dict[str, float] = {}
    for line in (HERE / "wordfreq_en.tsv").read_text(encoding="utf-8").splitlines():
        if "\t" in line:
            w, z = line.split("\t", 1)
            zipf[w] = float(z)

    three_of_six: dict[str, str] = {}
    for raw in (SOURCES / "3of6game.txt").read_text(encoding="utf-8").splitlines():
        s = raw.strip().lower()
        if not s:
            continue
        flag = "" if s[-1].isalpha() else s[-1]
        w = re.sub(r"[^a-z]+", "", s)
        if w and (w not in three_of_six or three_of_six[w] != ""):
            three_of_six[w] = flag

    stwl: dict[str, int] = {}
    for raw in (SOURCES / "spreadthewordlist.dict").read_text(encoding="utf-8").splitlines():
        s = raw.strip().lower()
        if ";" in s:
            w, sc = s.split(";", 1)
            stwl[w] = int(sc)

    decisions: dict[str, str] = {}
    for line in (HERE / "decisions.tsv").read_text(encoding="utf-8").splitlines()[1:]:
        if line.strip():
            parts = line.split("\t")
            decisions[parts[0]] = parts[1]

    subtlex = load_subtlex()
    return words, word_set, zipf, three_of_six, stwl, decisions, subtlex


def build_trie(words: list[str]) -> dict:
    root: dict = {}
    for w in words:
        if len(w) < MIN_LENGTH:
            continue
        node = root
        for ch in w:
            node = node.setdefault(ch, {})
        node["$"] = w
    return root


def solve_board_geometry(letters: list[str], size: int, trie: dict) -> dict[str, tuple[int, float]]:
    n = size * size
    center = (size - 1) / 2.0
    dists = [
        math.hypot((i % size) - center, (i // size) - center) / max(1.0, center)
        for i in range(n)
    ]
    neighbours = [
        [
            (i // size + dy) * size + (i % size + dx)
            for dy in (-1, 0, 1)
            for dx in (-1, 0, 1)
            if (dx or dy) and 0 <= (i % size) + dx < size and 0 <= (i // size) + dy < size
        ]
        for i in range(n)
    ]

    visited = [False] * n
    found_paths: dict[str, int] = {}
    found_dist: dict[str, float] = {}

    def dfs(pos: int, node: dict, dist_sum: float, depth: int) -> None:
        ch = letters[pos]
        if not ch:
            return
        nxt = node.get("q", {}).get("u") if ch == "q" else node.get(ch)
        if nxt is None:
            return

        ndist = dist_sum + dists[pos]
        ndepth = depth + 1
        word = nxt.get("$")
        if word is not None:
            mean_d = ndist / ndepth
            if word in found_paths:
                found_paths[word] += 1
                if mean_d < found_dist[word]:
                    found_dist[word] = mean_d
            else:
                found_paths[word] = 1
                found_dist[word] = mean_d

        visited[pos] = True
        for nb in neighbours[pos]:
            if not visited[nb]:
                dfs(nb, nxt, ndist, ndepth)
        visited[pos] = False

    for i in range(n):
        dfs(i, trie, 0.0, 0)

    return {w: (found_paths[w], found_dist[w]) for w in found_paths}


# ---------------------------------------------------------------------------
# 3. Morphology, prefixes, and transparent compound decomposition
# ---------------------------------------------------------------------------

FUNCTION_WORDS = {
    "the", "and", "for", "are", "but", "not", "you", "all", "can", "had", "her", "was",
    "one", "our", "out", "has", "his", "how", "its", "may", "now", "own", "too", "two",
    "who", "why", "with", "that", "this", "from", "have", "they", "what", "when", "will",
    "more", "some", "than", "then", "them", "into", "just", "over", "also", "even", "most",
    "such", "only", "very", "here", "ever",
}

TRANSPARENT_PREFIXES = (
    "under", "super", "inter", "trans", "counter", "multi", "micro", "macro", "cyber",
    "over", "anti", "auto", "down", "fore", "half", "mega", "mini", "mono", "nano",
    "non", "out", "pre", "pro", "sub", "dis", "mis", "mid", "neo", "bio", "eco", "geo",
    "un", "re", "co", "de", "be",
)


def candidate_stems(word: str, word_set: set[str]) -> list[str]:
    stems: list[str] = []

    def add(s: str, min_len: int = 3) -> None:
        if len(s) >= min_len and s != word and s in word_set and s not in FUNCTION_WORDS:
            stems.append(s)

    if word.endswith("ies"):
        add(word[:-3] + "y")
    if word.endswith("es"):
        add(word[:-2])
    if word.endswith("s") and not word.endswith("ss"):
        add(word[:-1])

    if word.endswith("ied"):
        add(word[:-3] + "y")
    if word.endswith("ed"):
        base = word[:-2]
        add(base)
        add(base + "e")
        if len(base) >= 4 and base[-1] == base[-2]:
            add(base[:-1])

    if word.endswith("ing"):
        base = word[:-3]
        add(base)
        add(base + "e")
        if len(base) >= 4 and base[-1] == base[-2]:
            add(base[:-1])

    for suffix, allow_double in (("ers", False), ("er", True), ("est", True), ("ly", False), ("ness", False)):
        if word.endswith(suffix):
            base = word[: -len(suffix)]
            add(base, min_len=4)
            add(base + "e", min_len=4)
            if base.endswith("i"):
                add(base[:-1] + "y", min_len=4)
            if allow_double and len(base) >= 4 and base[-1] == base[-2]:
                add(base[:-1], min_len=4)

    return list(dict.fromkeys(stems))


def decompose_score(word: str, clean_core: set[str], zipf: dict[str, float]) -> float:
    """
    Estimate transparency of a compound or prefixed word (e.g. thumbtacked, misdial, recheck, handclap).
    Returns the highest min-part Zipf across valid splits (0.0 if not cleanly decomposable).
    """
    best = 0.0

    # 1. Transparent prefix + clean core word (len >= 4)
    for pref in TRANSPARENT_PREFIXES:
        if word.startswith(pref):
            rest = word[len(pref) :]
            if len(rest) >= 4 and rest in clean_core:
                best = max(best, zipf.get(rest, 0.0))

    # 2. Two clean core words glued together (each len >= 3, at least one >= 4, both zipf >= 3.0)
    if len(word) >= 7:
        for i in range(3, len(word) - 2):
            left, right = word[:i], word[i:]
            if len(left) < 4 and len(right) < 4:
                continue
            if left in clean_core and right in clean_core:
                zl = zipf.get(left, 0.0)
                zr = zipf.get(right, 0.0)
                if zl >= 3.0 and zr >= 3.0:
                    best = max(best, min(zl, zr))

    return best


def inflection_type(word: str, word_set: set[str]) -> str:
    if word.endswith("ing"):
        return "ing"
    if word.endswith("ed"):
        return "ed"
    if word.endswith(("ness", "ly", "est", "ers", "er")):
        return "other"
    if (
        (word.endswith("s") and not word.endswith("ss") and word[:-1] in word_set)
        or (word.endswith("es") and word[:-2] in word_set)
        or (word.endswith("ies") and (word[:-3] + "y") in word_set)
    ):
        return "plural"
    return "base"


# ---------------------------------------------------------------------------
# 4. Main pipeline
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--min-players", type=int, default=20)
    parser.add_argument("--min-exposures", type=int, default=400)
    parser.add_argument("--min-boards", type=int, default=2)
    parser.add_argument("--cutoff", type=float, default=3.0)
    parser.add_argument("--delta", type=float, default=-0.25)
    args = parser.parse_args()

    words, word_set, zipf, three_of_six, stwl, decisions, subtlex = load_dictionary()
    clean_core = {w for w, flag in three_of_six.items() if flag == ""}
    trie = build_trie(words)
    cache = load_play_data(args.refresh, args.min_players)

    # --- Stage 1: Board geometry de-biasing ---
    obs_rows = []
    for board in cache["boards"]:
        geom = solve_board_geometry(board["letters"], board["size"], trie)
        n_words = max(1, len(geom))
        board_counts = cache["counts"].get(board["dateKey"], {})
        players = board["players"]

        for w, (path_count, center_dist) in geom.items():
            found = min(players, board_counts.get(w, 0))
            stems = candidate_stems(w, word_set)
            L = len(w)
            obs_rows.append(
                {
                    "word": w,
                    "found": found,
                    "players": players,
                    "len_4": int(L == 4),
                    "len_6": int(L == 6),
                    "len_7": int(L == 7),
                    "len_8": int(L == 8),
                    "len_9p": int(L >= 9),
                    "log_paths": math.log1p(path_count),
                    "center_dist": center_dist,
                    "is_5x5": int(board["size"] == 5),
                    "log_board_words": math.log(n_words) - math.log(150.0),
                    "board_minutes": board["time"] / 60.0 - 3.0,
                    "has_stem_on_board": int(any(s in geom for s in stems)),
                    "is_seed_word": int(board["seedWord"] == w),
                }
            )

    obs_df = pd.DataFrame(obs_rows)
    geom_cols = [
        "len_4", "len_6", "len_7", "len_8", "len_9p",
        "log_paths", "center_dist", "is_5x5", "log_board_words",
        "board_minutes", "has_stem_on_board", "is_seed_word",
    ]

    X_geom = obs_df[geom_cols].to_numpy(dtype=float)
    X_bin = np.vstack([X_geom, X_geom])
    y_bin = np.concatenate([np.ones(len(obs_df)), np.zeros(len(obs_df))])
    w_bin = np.concatenate(
        [obs_df["found"].to_numpy(dtype=float), (obs_df["players"] - obs_df["found"]).to_numpy(dtype=float)]
    )
    nonzero = w_bin > 0

    stage1 = LogisticRegression(max_iter=500)
    stage1.fit(X_bin[nonzero], y_bin[nonzero], sample_weight=w_bin[nonzero])

    ref_x = np.array([[0, 0, 0, 0, 0, math.log1p(1), 0.5, 0, 0.0, 0.0, 0, 0]])
    ref_eta = float(stage1.decision_function(ref_x)[0])

    obs_df["eta"] = stage1.decision_function(X_geom)
    prior_prec = 1.0 / (2.0 ** 2)

    emp_records = []
    for word, grp in obs_df.groupby("word", sort=False):
        etas = grp["eta"].to_numpy()
        founds = grp["found"].to_numpy()
        trials = grp["players"].to_numpy()

        def neg_log_post(d: float) -> float:
            z = etas + d
            log1p_exp = np.where(z > 0, z + np.log1p(np.exp(-z)), np.log1p(np.exp(z)))
            return float(np.sum(trials * log1p_exp - founds * z) + 0.5 * prior_prec * d * d)

        delta = float(minimize_scalar(neg_log_post, bounds=(-8.0, 8.0), method="bounded").x)
        exposures = int(trials.sum())
        total_found = int(founds.sum())
        emp_records.append(
            {
                "word": word,
                "boards": len(grp),
                "exposures": exposures,
                "raw_rate": total_found / exposures,
                "delta": delta,
                "adj_rate": float(expit(ref_eta + delta)),
            }
        )

    emp_df = pd.DataFrame(emp_records).set_index("word")

    # --- Build feature matrix for all 4+ letter dictionary words ---
    word_rows = []
    for w in words:
        if len(w) < MIN_LENGTH:
            continue
        z = zipf.get(w, 0.0)
        stems = candidate_stems(w, word_set)
        stem_z = max([z] + [zipf.get(s, 0.0) for s in stems])
        decomp_z = decompose_score(w, clean_core, zipf)

        in_3of6 = w in three_of_six
        flag = three_of_six.get(w, "none") if in_3of6 else "none"
        if in_3of6 and flag == "":
            flag = "clean"

        stwl_sc = stwl.get(w)
        infl = inflection_type(w, word_set)
        dec = decisions.get(w, "")
        curr_target = (dec == "target") if dec else (in_3of6 and z >= args.cutoff)

        sub = subtlex.get(w)
        sub_cdlow = sub[0] if sub else 0.0
        sub_low_ratio = sub[1] if sub else 0.5
        sub_cd = sub[2] if sub else 0.0
        in_subtlex = int(sub is not None)
        stem_sub_cdlow = max([sub_cdlow] + [subtlex[s][0] for s in stems if s in subtlex])

        word_rows.append(
            {
                "word": w,
                "current_tier": "target" if curr_target else "bonus",
                "decision": dec,
                "zipf": z,
                "zipf_is_zero": int(z == 0.0),
                "stem_zipf": stem_z,
                "stem_zipf_gain": max(0.0, stem_z - z),
                "decomp_zipf": decomp_z,
                "sub_cdlow": sub_cdlow,
                "stem_sub_cdlow_gain": max(0.0, stem_sub_cdlow - sub_cdlow),
                "sub_low_ratio": sub_low_ratio,
                "sub_proper_penalty": int(in_subtlex and sub_cd >= 1.0 and sub_low_ratio < 0.2),
                "in_subtlex": in_subtlex,
                "flag_3of6": flag,
                "in_3of6_clean": int(flag == "clean"),
                "flag_dollar": int(flag == "$"),
                "flag_marginal": int(flag in ("+", "^")),
                "flag_variant": int(flag == "&"),
                "flag_neologism": int(flag == "!"),
                "in_stwl": int(stwl_sc is not None),
                "stwl_score": stwl_sc if stwl_sc is not None else 0,
                "is_plural": int(infl == "plural"),
                "is_other_inflection": int(infl not in ("base", "plural")),
                "rare_letters": sum(c in "jqxz" for c in w),
            }
        )

    df = pd.DataFrame(word_rows).set_index("word").join(emp_df, how="left")
    df["boards"] = df["boards"].fillna(0).astype(int)
    df["exposures"] = df["exposures"].fillna(0).astype(int)

    old_features = [
        "zipf", "zipf_is_zero", "stem_zipf_gain",
        "in_3of6_clean", "flag_dollar", "flag_marginal", "flag_variant", "flag_neologism",
        "in_stwl", "stwl_score", "is_plural", "is_other_inflection", "rare_letters",
    ]
    new_features = old_features + [
        "sub_cdlow", "stem_sub_cdlow_gain", "sub_low_ratio", "sub_proper_penalty", "in_subtlex", "decomp_zipf",
    ]

    # --- Benchmark A: Real daily play data (4,007 well-observed words) ---
    train_mask = (df["boards"] >= args.min_boards) & (df["exposures"] >= args.min_exposures)
    train_df = df[train_mask].copy()
    y_play = (train_df["delta"] >= args.delta).astype(int).to_numpy()
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    print(f"\n=== BENCHMARK A: Real Daily Play Data (n={len(train_df):,}, 5-fold CV) ===")
    print(f"  {'Model':30s}  {'ROC-AUC':>8s}  {'Accuracy':>8s}")

    lr_old = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
    p_old = cross_val_predict(lr_old, train_df[old_features].to_numpy(float), y_play, cv=cv, method="predict_proba")[:, 1]
    print(f"  {'LogReg (before SUBTLEX)':30s}  {roc_auc_score(y_play, p_old):8.4f}  {accuracy_score(y_play, p_old >= 0.5)*100:7.1f}%")

    lr_new = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
    p_new = cross_val_predict(lr_new, train_df[new_features].to_numpy(float), y_play, cv=cv, method="predict_proba")[:, 1]
    print(f"  {'LogReg (+ SUBTLEX + compound)':30s}  {roc_auc_score(y_play, p_new):8.4f}  {accuracy_score(y_play, p_new >= 0.5)*100:7.1f}%")

    gbdt_new = HistGradientBoostingClassifier(max_depth=4, min_samples_leaf=30, max_iter=150, random_state=42)
    p_gbdt = cross_val_predict(gbdt_new, train_df[new_features].to_numpy(float), y_play, cv=cv, method="predict_proba")[:, 1]
    print(f"  {'HistGBDT (+ SUBTLEX + comp.)':30s}  {roc_auc_score(y_play, p_gbdt):8.4f}  {accuracy_score(y_play, p_gbdt >= 0.5)*100:7.1f}%")

    lr_new.fit(train_df[new_features].to_numpy(float), y_play)
    gbdt_new.fit(train_df[new_features].to_numpy(float), y_play)

    print("\nLogReg standardized feature weights on Play Data (top 10):")
    coefs = sorted(zip(new_features, lr_new.named_steps["logisticregression"].coef_[0]), key=lambda kv: abs(kv[1]), reverse=True)
    for name, coef in coefs[:10]:
        print(f"  {name:24s} {coef:+.3f}")

    # Score all words
    X_all = df[new_features].to_numpy(float)
    df["p_logreg"] = lr_new.predict_proba(X_all)[:, 1]
    df["p_gbdt"] = gbdt_new.predict_proba(X_all)[:, 1]

    # --- Benchmark B: Your Human-Labeled Test Set (test_set.tsv) ---
    if TEST_SET_PATH.exists():
        ts = pd.read_csv(TEST_SET_PATH, sep="\t").fillna("")
        labeled = ts[ts["label"] != ""].copy()
        labeled = labeled[labeled["word"].isin(df.index)].set_index("word")
        joined = labeled.join(df, how="left")

        y_human_play = (joined["label"] == "play").astype(int).to_numpy()
        y_human_keep = (joined["label"] != "remove").astype(int).to_numpy()

        print(f"\n=== BENCHMARK B: Your Human Test Set ({len(joined)} labeled / {len(ts)} total) ===")
        print(f"  Labels: {joined['label'].value_counts().to_dict()}")

        # Evaluate zero-shot (trained ONLY on play data) + 5-fold CV trained directly on human labels
        print("\n  Task 1: Predicting YOUR `play` vs `bonus/remove` (ROC-AUC):")
        print(f"    {'Zipf alone':32s}  {roc_auc_score(y_human_play, joined['zipf']):8.4f}")
        print(f"    {'SUBTLEX Cdlow alone':32s}  {roc_auc_score(y_human_play, joined['sub_cdlow']):8.4f}")
        print(f"    {'3of6 + Zipf baseline':32s}  {roc_auc_score(y_human_play, np.where(joined['flag_3of6']!='none', joined['zipf'], joined['zipf']-10)):8.4f}")
        print(f"    {'Play-trained LogReg (zero-shot)':32s}  {roc_auc_score(y_human_play, joined['p_logreg']):8.4f}")
        print(f"    {'Play-trained GBDT (zero-shot)':32s}  {roc_auc_score(y_human_play, joined['p_gbdt']):8.4f}")

        if y_human_play.sum() >= 10 and (len(y_human_play) - y_human_play.sum()) >= 10:
            lr_hum = make_pipeline(StandardScaler(), LogisticRegression(max_iter=500))
            p_hum = cross_val_predict(lr_hum, joined[new_features].to_numpy(float), y_human_play, cv=cv, method="predict_proba")[:, 1]
            print(f"    {'Human-trained LogReg (5-fold CV)':32s}  {roc_auc_score(y_human_play, p_hum):8.4f}  (acc={accuracy_score(y_human_play, p_hum>=0.5)*100:.1f}%)")

            dt_hum = DecisionTreeClassifier(max_depth=3, min_samples_leaf=10, random_state=42)
            p_dt = cross_val_predict(dt_hum, joined[new_features].to_numpy(float), y_human_play, cv=cv, method="predict_proba")[:, 1]
            print(f"    {'Human-trained Tree d=3 (CV)':32s}  {roc_auc_score(y_human_play, p_dt):8.4f}  (acc={accuracy_score(y_human_play, p_dt>=0.5)*100:.1f}%)")
            dt_hum.fit(joined[new_features].to_numpy(float), y_human_play)
            print("\n  DecisionTree (depth=3) fit to YOUR labels (class 1 = play):")
            print(export_text(dt_hum, feature_names=new_features, decimals=2))

        if (len(y_human_keep) - y_human_keep.sum()) >= 5:
            print("  Task 2: Predicting YOUR `keep (play/bonus)` vs `remove` (ROC-AUC):")
            print(f"    {'Zipf alone':32s}  {roc_auc_score(y_human_keep, joined['zipf']):8.4f}")
            print(f"    {'SUBTLEX Cdlow alone':32s}  {roc_auc_score(y_human_keep, joined['sub_cdlow']):8.4f}")
            print(f"    {'Play-trained LogReg (zero-shot)':32s}  {roc_auc_score(y_human_keep, joined['p_logreg']):8.4f}")

    # --- Save updated TSVs ---
    out_cols = [
        "current_tier", "decision", "p_logreg", "p_gbdt",
        "zipf", "stem_zipf", "decomp_zipf", "sub_cdlow", "sub_low_ratio",
        "flag_3of6", "boards", "exposures", "raw_rate", "adj_rate", "delta",
    ]
    export = df[out_cols].copy()
    for col in ("p_logreg", "p_gbdt"):
        export[col] = export[col].round(3)
    for col in ("zipf", "stem_zipf", "decomp_zipf", "sub_cdlow", "sub_low_ratio", "delta"):
        export[col] = export[col].round(2)
    for col in ("raw_rate", "adj_rate"):
        export[col] = (export[col] * 100).round(1)

    export.sort_values("p_logreg", ascending=False).to_csv(OUT_DIR / "familiarity_scores.tsv", sep="\t")

    # Also showcase proper-noun homographs caught by SUBTLEX
    homographs = export[(export["flag_3of6"] == "none") & (df["sub_proper_penalty"] == 1)].sort_values("zipf", ascending=False)
    homographs.to_csv(OUT_DIR / "proper_noun_homographs.tsv", sep="\t")
    print(f"Proper-noun homographs caught in STWL∩scrabble via SUBTLEX lowercase ratio: {len(homographs)}")
    print("  top 20:", " ".join(homographs.head(20).index.tolist()))


if __name__ == "__main__":
    main()
