import os
import re

ADD_HEADER = "word\ttier\ttag"
REMOVE_HEADER = "word\treason"
REVIEWED_HEADER = "word"
INFLECTION_MINIMUM = 3
SHORT_VOWEL = re.compile(r"^[^aeiou]*(qu)?[aeiou][^aeiouwxy]$")


def read_lines(path):
    if not path.exists():
        return {}
    lines = {}
    for line in path.read_text(encoding="utf-8").splitlines()[1:]:
        word = line.split("\t")[0].strip()
        if not word:
            continue
        if word in lines:
            raise ValueError(f"{path.name}: {word} is listed twice")
        lines[word] = line
    return lines


def write_lines(path, header, lines):
    temporary = path.with_name(f".{path.name}.tmp")
    temporary.write_text("\n".join([header, *(lines[word] for word in sorted(lines))]) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def list_forms(word):
    forms = [word + ("es" if re.search(r"(s|x|z|ch|sh)$", word) else "s")]
    if word.endswith("o"):
        forms.append(word + "es")
    if re.search(r"[^aeiou]y$", word):
        return [word[:-1] + "ies", word[:-1] + "ied", word + "ing"]
    if word.endswith("e"):
        return [*forms, word + "d", word[:-1] + "ing", *([word + "ing"] if re.search(r"[eoy]e$", word) else [])]
    if not SHORT_VOWEL.search(word):
        forms += [word + "ed", word + "ing"]
    return forms + [word + word[-1] + ending for ending in ("ed", "ing")]


def list_bases(word):
    bases = [word]
    for ending in ("s", "es", "ed", "d", "ing", "ies", "ied"):
        if word.endswith(ending) and not word.endswith("ss"):
            stem = word[: -len(ending)]
            bases += [stem, stem + "e", stem + "y", stem[:-1]]
    return [base for base in bases if len(base) >= INFLECTION_MINIMUM and (base == word or word in list_forms(base))]


def find_base(word, frequencies):
    bases = [base for base in list_bases(word) if base != word and base in frequencies]
    roots = [base for base in bases if not any(root != base and root in frequencies for root in list_bases(base))]
    return max(roots or bases, key=lambda base: (frequencies[base], len(base)), default="")


def find_family(word, frequencies):
    base = find_base(word, frequencies) or word
    forms = [form for form in list_forms(base) if form in frequencies and find_base(form, frequencies) == base]
    family = [base, *forms]
    return list(dict.fromkeys([*family, word]))


class Choices:
    def __init__(self, folder):
        self.files = {
            "added": (folder / "add.tsv", ADD_HEADER),
            "removed": (folder / "remove.tsv", REMOVE_HEADER),
            "reviewed": (folder / "reviewed.tsv", REVIEWED_HEADER),
        }
        self.history = []
        self.load()

    def load(self):
        self.lines = {name: read_lines(path) for name, (path, _) in self.files.items()}

    def get_state(self, word, rule_tier):
        if word in self.lines["removed"]:
            return "removed", self.lines["removed"][word].split("\t")[1]
        if word in self.lines["added"]:
            fields = [*self.lines["added"][word].split("\t"), ""]
            return fields[1], fields[2]
        return rule_tier or "out", ""

    def write_changes(self, changes):
        self.load()
        previous = {word: {name: self.lines[name].get(word) for name in self.files} for word in changes}
        changed_files = set()
        for word, lines in changes.items():
            for name, line in lines.items():
                if self.lines[name].get(word) == line:
                    continue
                changed_files.add(name)
                if line is None:
                    del self.lines[name][word]
                else:
                    self.lines[name][word] = line
        for name in changed_files:
            path, header = self.files[name]
            write_lines(path, header, self.lines[name])
        return previous

    def save(self, changes):
        self.history.append(self.write_changes(changes))

    def set_tier(self, rule_tiers, tier, tag=None):
        self.load()
        changes = {}
        for word, rule_tier in rule_tiers.items():
            state, detail = self.get_state(word, rule_tier)
            kept_tag = tag if tag is not None else "" if state == "removed" else detail
            line = "\t".join([word, tier, *([kept_tag] if kept_tag else [])])
            changes[word] = {"added": line, "removed": None, "reviewed": word}
        self.save(changes)

    def remove(self, words, reason):
        self.save({word: {"added": None, "removed": f"{word}\t{reason}", "reviewed": word} for word in words})

    def clear(self, words):
        self.save({word: {"added": None, "removed": None, "reviewed": None} for word in words})

    def accept(self, rule_tiers):
        self.load()
        changes = {}
        for word, rule_tier in rule_tiers.items():
            state, _ = self.get_state(word, rule_tier)
            is_pinned = word in self.lines["added"] or state not in ("target", "bonus")
            changes[word] = {"reviewed": word} if is_pinned else {"added": f"{word}\t{state}", "reviewed": word}
        self.save(changes)

    def undo(self):
        if not self.history:
            return []
        previous = self.history[-1]
        self.write_changes(previous)
        self.history.pop()
        return list(previous)

    def read_decisions(self):
        return {name: self.files[name][0].read_text(encoding="utf-8") for name in ("added", "removed")}
