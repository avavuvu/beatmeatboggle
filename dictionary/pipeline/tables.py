import csv
from pathlib import Path

ROOT = Path(__file__).parent.parent
SOURCES = ROOT / "sources"
CHOICES = ROOT / "choices"
DATA = ROOT / "data"
EVIDENCE_PATH = ROOT / "build" / "evidence.tsv"
WORD_LIST_PATH = ROOT / "dinhvu_wordlist.tsv"


def read_table(path):
    with path.open(encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file, delimiter="\t", quoting=csv.QUOTE_NONE, restval=""))


def write_table(path, columns, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = ["\t".join(columns)]
    lines += ["\t".join(str(row.get(column, "")) for column in columns) for row in rows]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def read_word_list(path):
    lines = path.read_text(encoding="utf-8").splitlines()
    return {line.strip().lower() for line in lines if line.strip()}
