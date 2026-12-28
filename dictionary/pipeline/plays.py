# /// script
# requires-python = ">=3.13"
# ///

import json
from collections import Counter

from tables import DATA, ROOT, read_word_list, write_table

GAME_ROOT = ROOT.parent
PLAY_DATA = GAME_ROOT / "scripts" / "data" / "wordlist_review" / "play_word_counts.json"


def build_trie(words):
    trie = {}
    for word in words:
        node = trie
        for letter in word:
            node = node.setdefault(letter, {})
        node["$"] = word
    return trie


def get_neighbours(position, size):
    row, column = divmod(position, size)
    rows = range(max(0, row - 1), min(size, row + 2))
    columns = range(max(0, column - 1), min(size, column + 2))
    cells = [other_row * size + other_column for other_row in rows for other_column in columns]
    return [cell for cell in cells if cell != position]


def solve_board(letters, size, trie):
    neighbours = [get_neighbours(position, size) for position in range(size * size)]
    words = set()

    def visit(position, node, visited):
        tile = "qu" if letters[position] == "q" else letters[position]
        for letter in tile:
            node = node.get(letter)
            if node is None:
                return
        if "$" in node:
            words.add(node["$"])
        for neighbour in neighbours[position]:
            if not visited >> neighbour & 1:
                visit(neighbour, node, visited | 1 << neighbour)

    for position, tile in enumerate(letters):
        if tile:
            visit(position, trie, 1 << position)
    return words


def main():
    play_data = json.loads(PLAY_DATA.read_text(encoding="utf-8"))
    found = Counter()
    for counts in play_data["counts"].values():
        found.update(counts)

    words = read_word_list(GAME_ROOT / "static" / "wordList.txt") | set(found)
    trie = build_trie(words)
    seen = Counter()
    boards = Counter()
    for board in play_data["boards"]:
        for word in solve_board(board["letters"], board["size"], trie):
            seen[word] += board["players"]
            boards[word] += 1

    rows = [
        {"word": word, "boards": boards[word], "seen": seen[word], "found": min(found[word], seen[word])}
        for word in sorted(seen)
    ]
    write_table(DATA / "plays.tsv", ["word", "boards", "seen", "found"], rows)
    print(f"{len(rows)} words seen on {len(play_data['boards'])} boards")


if __name__ == "__main__":
    main()
