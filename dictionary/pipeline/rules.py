MINIMUM_CROSSWORD = 30
STRONG_CROSSWORD = 50
SHORT_LENGTH = 5
SHORT_CROSSWORD = 60
TARGET_SCORE = 80
TARGET_ZIPF = 2.3
FORM_SCORE = 50
INDEPENDENT_ZIPF = 1.0
CONTRACTIONS = set(
    "arent cant couldnt didnt doesnt dont hadnt hasnt havent hes isnt itll ive shes shouldnt thats theres "
    "theyd theyll theyre theyve wasnt weve werent whats wheres whos wont wouldnt youd youll youre youve".split()
)

REGION_PAIRS = [
    ("isation", "ization"), ("isations", "izations"), ("ise", "ize"), ("ises", "izes"), ("ised", "ized"),
    ("iser", "izer"), ("isers", "izers"), ("ising", "izing"), ("yse", "yze"), ("yses", "yzes"),
    ("ysed", "yzed"), ("yser", "yzer"), ("ysing", "yzing"), ("our", "or"), ("ours", "ors"),
    ("oured", "ored"), ("ouring", "oring"), ("ourful", "orful"), ("ourless", "orless"),
    ("ourable", "orable"), ("ourite", "orite"), ("ourites", "orites"), ("tre", "ter"), ("tres", "ters"),
    ("bre", "ber"), ("bres", "bers"), ("lled", "led"), ("lling", "ling"), ("ller", "ler"),
    ("llers", "lers"), ("ence", "ense"), ("ences", "enses"),
]
MINIMUM_REGION_STEM = 3
NOT_REGIONAL = set("four tour hour pour sour dour your flour scour succour hours tours pours sours fours".split())


def explain_entry(entry):
    word = entry["word"]
    is_short = len(word) <= SHORT_LENGTH
    crossword = entry["crossword"]
    if entry["core_flag"] is not None:
        return "12dicts"
    if len(word) < 4 or (word in CONTRACTIONS and not entry["is_in_enable"]):
        return ""
    if entry["is_name_like"]:
        return ""
    if not entry["is_in_enable"] or crossword < (SHORT_CROSSWORD if is_short else MINIMUM_CROSSWORD):
        return ""
    if entry["relative"] and entry["relative_zipf"] >= 2:
        return f"form of {entry['relative']}"
    if entry["compound_zipf"] >= 3:
        return f"compound of {entry['compound']}"
    if entry["films"] >= 2 and entry["score"] >= 40:
        return "ENABLE"
    if not is_short and (entry["zipf"] >= 2 or entry["films"] >= 1):
        return "ENABLE"
    if len(word) >= 5 and crossword >= STRONG_CROSSWORD and entry["zipf"] >= 1:
        return "ENABLE"
    return ""


def is_unlisted_contraction(entry):
    return entry["word"] in CONTRACTIONS and entry["core_flag"] is None


def choose_tier(entry):
    if is_unlisted_contraction(entry):
        return "bonus"
    is_target = entry["score"] >= TARGET_SCORE and entry["zipf"] >= TARGET_ZIPF
    return "target" if is_target else "bonus"


def is_ordinary_form(entry):
    return bool(entry["base"]) and (entry["core_flag"] == "" or entry["score"] >= FORM_SCORE)


def choose_family_tier(entry, evidence, added):
    base = entry["base"]
    if is_unlisted_contraction(entry) or not is_ordinary_form(entry) or entry["zipf"] >= evidence[base]["zipf"] + INDEPENDENT_ZIPF:
        return choose_tier(entry)
    if base in added:
        return "bonus" if added[base]["tag"] == "swear" else added[base]["tier"]
    if choose_tier(evidence[base]) == "target":
        return "target"
    return choose_tier(entry)


def find_regions(words):
    regions = {}
    for word in words:
        if word in NOT_REGIONAL:
            continue
        for british, american in REGION_PAIRS:
            if not word.endswith(british) or len(word) - len(british) < MINIMUM_REGION_STEM:
                continue
            other = word[: -len(british)] + american
            if other in words:
                regions[word] = "british"
                regions[other] = "american"
    return regions
