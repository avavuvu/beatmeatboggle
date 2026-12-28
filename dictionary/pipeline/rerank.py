# /// script
# requires-python = ">=3.13"
# dependencies = ["textual==8.2.8"]
# ///

import json
import re
import subprocess
import webbrowser
from collections import Counter

from choices import Choices, find_family, list_forms
from find_missing import MISSING_PATH
from rich.text import Text
from rules import MINIMUM_CROSSWORD, TARGET_SCORE, TARGET_ZIPF
from tables import CHOICES, DATA, EVIDENCE_PATH, ROOT, WORD_LIST_PATH, read_table, read_word_list
from textual import work
from textual.app import App
from textual.widgets import Input, Static
from wiktionary import fetch_definitions, get_page_url

GAME_ROOT = ROOT.parent
BORDER_SCORE = 3
BORDER_ZIPF = 0.1
BORDER_LENGTHS = range(3, 9)
QUEUE_KEYS = {
    "1": "borderline",
    "2": "on boards",
    "3": "new",
    "4": "added",
    "5": "cut",
    "6": "second opinion",
    "7": "missing",
}
DISAGREEMENTS_PATH = ROOT / "build" / "disagreements.tsv"
REASON_KEYS = {"n": "name", "a": "abbreviation", "f": "foreign", "o": "obscure", "s": "slur"}
TAG_KEYS = {"s": "swear", "n": "name", "a": "australian", "c": ""}
TIER_KEYS = {"t": "target", "b": "bonus"}
NEXT_TIER = {"": "target", "target": "bonus", "bonus": ""}
STYLES = {"target": "bold green", "bonus": "yellow", "removed": "red", "out": "dim"}
HELP = (
    "t target   b bonus   x remove   space fine as is   g tag   f family   r reset   u undo\n"
    "d definition   w wiktionary page   / search   p puzzle   c only targets, only bonus, all   q quit\n"
    + "   ".join(f"{key} {name}" for key, name in QUEUE_KEYS.items())
)
PROMPTS = {
    "remove": "remove as:  n name   a abbreviation   f foreign   o obscure   s slur   esc cancel",
    "tag": "tag as:  s swear   n name   a australian   c clear   esc cancel",
}


def load_puzzles():
    path = GAME_ROOT / "src/lib/puzzle/testPuzzles.json"
    if not path.exists():
        return {}
    puzzles = json.loads(path.read_text(encoding="utf-8"))
    return {number: [*puzzle["targets"], *puzzle["bonusWords"]] for number, puzzle in enumerate(puzzles, start=1)}


class WordData:
    def __init__(self):
        self.evidence = {row["word"]: row for row in read_table(EVIDENCE_PATH)}
        self.built = {word for word, row in self.evidence.items() if row["is_accepted"] == "yes"}
        self.boards = {row["word"]: int(row["boards"]) for row in read_table(DATA / "plays.tsv")}
        self.puzzles = load_puzzles()
        live_path = GAME_ROOT / "static" / "wordList.txt"
        self.live = read_word_list(live_path) if live_path.exists() else set()
        disagreements = read_table(DISAGREEMENTS_PATH) if DISAGREEMENTS_PATH.exists() else []
        self.disagreements = {row["word"]: row for row in disagreements}
        self.missing = read_word_list(MISSING_PATH) if MISSING_PATH.exists() else set()
        self.missing_forms = {
            form
            for word in self.missing
            for form in list_forms(word)
            if self.get_number(form, "crossword") >= MINIMUM_CROSSWORD
        }

    def get_number(self, word, column):
        return float(self.evidence.get(word, {}).get(column) or 0)

    def get_rule_tier(self, word):
        return self.evidence.get(word, {}).get("rule_tier", "")

    def is_borderline(self, word):
        row = self.evidence[word]
        if len(word) not in BORDER_LENGTHS or not row["score"] or not row["rule_tier"] or row["base"]:
            return False
        score_gap = int(row["score"]) - TARGET_SCORE
        zipf_gap = round(float(row["zipf"]) - TARGET_ZIPF, 2)
        if row["rule_tier"] == "target":
            return score_gap < BORDER_SCORE or zipf_gap < BORDER_ZIPF
        return score_gap >= -BORDER_SCORE and zipf_gap >= -BORDER_ZIPF

    def list_queue(self, name, choices):
        added, removed = choices.lines["added"], choices.lines["removed"]
        by_boards = lambda word: (-self.boards.get(word, 0), word)
        if name == "borderline":
            words = [word for word in self.built if word not in added and self.is_borderline(word)]
            return sorted(words, key=by_boards)
        if name == "on boards":
            return sorted((word for word in self.built if word in self.boards), key=by_boards)
        if name == "new":
            return sorted((word for word in self.built - self.live if len(word) >= 4), key=lambda word: (len(word), word))
        if name == "added":
            return sorted(added)
        if name == "second opinion":
            return [word for word in self.disagreements if word not in removed]
        if name == "missing":
            words = self.missing - self.built - set(added) - set(removed)
            return sorted(words, key=lambda word: (-self.get_number(word, "zipf"), word))
        if name == "cut":
            words = self.live - self.built - set(removed)
            return sorted(words, key=lambda word: (-self.get_number(word, "found"), word))
        return []

    def search(self, term):
        pattern = re.compile(re.escape(term if "*" in term else f"{term}*").replace(r"\*", ".*"))
        words = [word for word in self.evidence if pattern.fullmatch(word)]
        words.sort(key=lambda word: (word != term, word not in self.built, word))
        if term.isalpha() and term not in self.evidence:
            words.insert(0, term)
        return words


class RerankApp(App):
    CSS = """
    Screen { layout: vertical; }
    #title { height: 2; padding: 0 1; }
    #rows { height: 1fr; padding: 0 1; }
    #detail { height: auto; max-height: 14; padding: 0 1; border-top: solid $primary; }
    #prompt { display: none; }
    #help { height: auto; padding: 0 1; border-top: solid $primary; }
    """
    AUTO_FOCUS = None
    ENABLE_COMMAND_PALETTE = False

    def __init__(self):
        super().__init__()
        self.data_words = WordData()
        self.choices = Choices(CHOICES)
        self.vocabulary = {}
        self.add_vocabulary(self.data_words.built | self.data_words.live | set(self.choices.lines["added"]))
        self.definitions = {}
        self.shown_definition = ""
        self.full_queue = []
        self.queue = []
        self.shown_tier = ""
        self.queue_name = ""
        self.cursor = 0
        self.mode = ""
        self.is_family = False
        self.message = ""

    def list_frequencies(self, words):
        return {word: self.data_words.get_number(word, "zipf") for word in words}

    def add_vocabulary(self, words):
        self.vocabulary.update(self.list_frequencies(words))

    def get_family(self, word):
        if self.queue_name == "second opinion":
            return self.list_unsettled_family(word)
        if self.queue_name != "missing":
            return find_family(word, self.vocabulary)
        missing = self.list_frequencies(self.data_words.missing | self.data_words.missing_forms)
        return find_family(word, self.vocabulary | missing)

    def list_unsettled_family(self, word):
        reviewed = self.choices.lines["reviewed"]
        tier = self.get_state(word)[0]
        family = find_family(word, self.vocabulary)
        return [form for form in family if form == word or (form not in reviewed and self.get_state(form)[0] == tier)]

    def compose(self):
        yield Static(id="title")
        yield Static(id="rows")
        yield Static(id="detail")
        yield Input(id="prompt")
        yield Static(HELP, id="help")

    def on_mount(self):
        self.open_queue("borderline")

    def on_resize(self):
        self.call_after_refresh(self.render_screen)

    def open_queue(self, name, words=None):
        if words is None:
            reviewed = self.choices.lines["reviewed"]
            words = [word for word in self.data_words.list_queue(name, self.choices) if word not in reviewed]
        self.full_queue = words
        self.queue_name = name
        self.queue = self.list_shown_words()
        self.cursor = 0
        self.reset_word_view()

    def list_shown_words(self):
        if not self.shown_tier:
            return self.full_queue
        return [word for word in self.full_queue if self.get_state(word)[0] == self.shown_tier]

    def show_next_tier(self):
        word = self.get_word()
        self.shown_tier = NEXT_TIER[self.shown_tier]
        self.queue = self.list_shown_words()
        self.cursor = self.queue.index(word) if word in self.queue else 0
        self.reset_word_view()

    def get_word(self):
        return self.queue[self.cursor] if self.queue else ""

    def get_selection(self):
        word = self.get_word()
        return self.get_family(word) if self.is_family else [word]

    def get_state(self, word):
        return self.choices.get_state(word, self.data_words.get_rule_tier(word))

    def reset_word_view(self):
        self.mode = ""
        self.is_family = self.queue_name == "second opinion"
        self.shown_definition = ""
        self.render_screen()

    def move_cursor(self, distance):
        self.cursor = max(0, min(len(self.queue) - 1, self.cursor + distance)) if self.queue else 0
        self.reset_word_view()

    def format_row(self, word, is_current):
        row = self.data_words.evidence.get(word, {})
        state, detail = self.get_state(word)
        seen = int(row.get("seen") or 0)
        found = f"{100 * int(row['found']) / seen:.0f}%" if seen else ""
        frequency = f"{float(row['zipf']):.2f}" if row else ""
        source = row.get("source", "") or "not in list"
        text = Text(no_wrap=True, overflow="ellipsis")
        text.append("> " if is_current else "  ")
        text.append(f"{word:<20}", style="bold" if is_current else "")
        text.append(f"{state:<9}", style=STYLES[state])
        text.append(f"{row.get('score', ''):>5}  {frequency:>5}  {found:>5}  ")
        text.append(f"{detail:<13}{source}")
        if word in self.choices.lines["reviewed"]:
            text.append("  ✓", style="green")
        return text

    def format_detail(self):
        word = self.get_word()
        if not word:
            if self.shown_tier and self.full_queue:
                return Text(f"No {self.shown_tier} words in this queue. Press c to see the rest.")
            scripts = {
                "missing": (MISSING_PATH, "find_missing.py"),
                "second opinion": (DISAGREEMENTS_PATH, "find_disagreements.py"),
            }
            path, script = scripts.get(self.queue_name, (None, ""))
            is_unsearched = path is not None and not path.exists()
            return Text(f"Run {script} first." if is_unsearched else "Nothing left in this queue.")
        puzzles = [str(number) for number, words in self.data_words.puzzles.items() if word in words]
        family = self.get_family(word)
        text = Text()
        text.append(word, style="bold")
        text.append(f"   boards: {self.data_words.boards.get(word, 0)}   puzzles: {', '.join(puzzles) or 'none'}")
        if word in self.data_words.disagreements:
            text.append(f"   second opinion: {self.data_words.disagreements[word]['suggestion']}", style="bold cyan")
        text.append("\nfamily: ", style="bold reverse" if self.is_family else "")
        for member in family:
            text.append(f"{member} ", style=STYLES[self.get_state(member)[0]])
        if self.is_family:
            text.append("  next key applies to all of them")
        if self.shown_definition:
            text.append(f"\n{self.shown_definition}")
        if self.mode in PROMPTS:
            text.append(f"\n{PROMPTS[self.mode]}", style="bold cyan")
        if self.message:
            text.append(f"\n{self.message}", style="cyan")
        return text

    def render_screen(self):
        position = f"{self.cursor + 1:,} / {len(self.queue):,}" if self.queue else "empty"
        name = f"{self.queue_name}, only {self.shown_tier}" if self.shown_tier else self.queue_name
        title = Text(f"{name}   {position}   {len(self.choices.history)} choices this session")
        title.append(f"\n  {'word':<20}{'now':<9}{'score':>5}  {'freq':>5}  {'found':>5}  {'tag':<13}source", style="dim")
        self.query_one("#title", Static).update(title)
        self.query_one("#detail", Static).update(self.format_detail())
        height = max(1, self.query_one("#rows").size.height)
        start = max(0, min(self.cursor - height // 3, len(self.queue) - height))
        visible = self.queue[start : start + height]
        rows = [self.format_row(word, start + index == self.cursor) for index, word in enumerate(visible)]
        self.query_one("#rows", Static).update(Text("\n").join(rows))

    def apply_choice(self, change, description):
        words = self.get_selection()
        try:
            change(words)
        except (OSError, ValueError) as error:
            self.message = f"Not saved. {error}"
            self.reset_word_view()
            return
        self.add_vocabulary(words)
        self.message = f"{', '.join(words)}: {description}"
        self.move_cursor(1)

    def set_tier(self, tier, tag=None):
        get_rule_tier = self.data_words.get_rule_tier
        self.apply_choice(
            lambda words: self.choices.set_tier({word: get_rule_tier(word) for word in words}, tier, tag), tier
        )

    def set_tag(self, tag):
        state = self.get_state(self.get_word())[0]
        if state not in ("target", "bonus"):
            self.message = "Make it a target or bonus word first."
            self.reset_word_view()
            return
        self.set_tier(state, tag)

    def undo(self):
        try:
            words = self.choices.undo()
        except (OSError, ValueError) as error:
            words = []
            self.message = f"Not undone. {error}"
        else:
            self.message = f"Undid {', '.join(words)}" if words else "Nothing to undo."
        positions = [self.queue.index(word) for word in words if word in self.queue]
        if positions and self.cursor not in positions:
            self.cursor = max((position for position in positions if position <= self.cursor), default=positions[0])
        self.reset_word_view()

    @work(thread=True, exclusive=True)
    def load_definition(self, word):
        try:
            definition = "\n".join(fetch_definitions(word))
        except (OSError, ValueError, KeyError) as error:
            self.call_from_thread(self.show_definition, word, f"Wiktionary did not answer ({error}). Press w to open it.")
            return
        self.definitions[word] = definition
        self.call_from_thread(self.show_definition, word, definition)

    def show_definition(self, word, definition):
        if word == self.get_word():
            self.shown_definition = definition
            self.render_screen()

    def request_definition(self):
        word = self.get_word()
        if word in self.definitions:
            self.show_definition(word, self.definitions[word])
            return
        self.show_definition(word, "Looking it up...")
        self.load_definition(word)

    def open_prompt(self, mode, placeholder):
        self.mode = mode
        prompt = self.query_one("#prompt", Input)
        prompt.placeholder = placeholder
        prompt.value = ""
        prompt.display = True
        prompt.focus()

    def close_prompt(self):
        self.mode = ""
        self.query_one("#prompt", Input).display = False
        self.set_focus(None)
        self.call_after_refresh(self.render_screen)

    def on_input_submitted(self, event):
        value = event.value.strip().lower()
        mode = self.mode
        self.close_prompt()
        if mode == "search" and value:
            self.open_queue(f"search: {value}", self.data_words.search(value))
        if mode == "puzzle" and value.isdigit() and int(value) in self.data_words.puzzles:
            self.open_queue(f"puzzle {value}", self.data_words.puzzles[int(value)])

    def on_key(self, event):
        if self.mode in ("search", "puzzle"):
            if event.key == "escape":
                self.close_prompt()
            return
        event.stop()
        self.message = ""
        if self.mode:
            self.handle_mode_key(event.key)
        else:
            self.handle_key(event.key)

    def handle_mode_key(self, key):
        mode = self.mode
        self.mode = ""
        if mode == "remove" and key in REASON_KEYS:
            reason = REASON_KEYS[key]
            self.apply_choice(lambda words: self.choices.remove(words, reason), f"removed, {reason}")
        elif mode == "tag" and key in TAG_KEYS:
            self.set_tag(TAG_KEYS[key])
        else:
            self.render_screen()

    def handle_key(self, key):
        page = max(1, self.query_one("#rows").size.height - 1)
        moves = {"up": -1, "k": -1, "down": 1, "j": 1, "pageup": -page, "pagedown": page}
        if key in moves:
            self.move_cursor(moves[key])
        elif key in QUEUE_KEYS:
            self.open_queue(QUEUE_KEYS[key])
        elif key == "slash":
            self.open_prompt("search", "word, start of a word, or a pattern like *ing")
        elif key == "p":
            self.open_prompt("puzzle", f"puzzle number, 1 to {len(self.data_words.puzzles)}")
        elif key == "c":
            self.show_next_tier()
        elif key == "u":
            self.undo()
        elif key == "q":
            self.exit()
        elif self.get_word():
            self.handle_word_key(key)

    def handle_word_key(self, key):
        if key in TIER_KEYS:
            self.set_tier(TIER_KEYS[key])
        elif key == "space":
            get_rule_tier = self.data_words.get_rule_tier
            self.apply_choice(
                lambda words: self.choices.accept({word: get_rule_tier(word) for word in words}), "fine as is"
            )
        elif key == "r":
            self.apply_choice(self.choices.clear, "back to the rules")
        elif key == "x":
            self.mode = "remove"
            self.render_screen()
        elif key == "g":
            self.mode = "tag"
            self.render_screen()
        elif key == "f":
            self.is_family = not self.is_family
            self.render_screen()
        elif key == "d":
            self.request_definition()
        elif key == "w":
            webbrowser.open(get_page_url(self.get_word()))


def read_tiers():
    return {row["word"]: row["tier"] for row in read_table(WORD_LIST_PATH)}


def rebuild_list():
    before = read_tiers()
    print("Rebuilding the list...")
    subprocess.run(["uv", "run", "--quiet", str(ROOT / "pipeline" / "build.py")], check=True)
    after = read_tiers()
    moves = Counter(
        (before.get(word, "out"), after.get(word, "out"))
        for word in before.keys() | after.keys()
        if before.get(word) != after.get(word)
    )
    for (old, new), count in sorted(moves.items()):
        print(f"{old} -> {new}: {count}")


def main():
    app = RerankApp()
    before = app.choices.read_decisions()
    app.run()
    if app.choices.read_decisions() != before:
        rebuild_list()


if __name__ == "__main__":
    main()
