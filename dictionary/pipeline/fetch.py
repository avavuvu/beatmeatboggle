# /// script
# requires-python = ">=3.13"
# ///

import hashlib
import io
import sys
import urllib.request
import zipfile

from tables import DATA, SOURCES, read_table


def compute_checksum(content):
    return hashlib.sha256(content).hexdigest()


def download_source(source):
    with urllib.request.urlopen(source["url"], timeout=120) as response:
        content = response.read()
    if not source["member"]:
        return content
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        return archive.read(source["member"])


def main():
    SOURCES.mkdir(exist_ok=True)
    has_failure = False
    for source in read_table(DATA / "sources.tsv"):
        if not source["file"]:
            continue
        path = SOURCES / source["file"]
        content = path.read_bytes() if path.exists() else download_source(source)
        if compute_checksum(content) != source["sha256"]:
            print(f"{source['name']}: checksum does not match sources.tsv")
            has_failure = True
            continue
        path.write_bytes(content)
        print(f"{source['name']}: ok")
    sys.exit(1 if has_failure else 0)


if __name__ == "__main__":
    main()
