import html
import json
import re
import urllib.error
import urllib.parse
import urllib.request

API = "https://en.wiktionary.org/api/rest_v1/page/definition/"
PAGE = "https://en.wiktionary.org/wiki/"
MAXIMUM_SENSES = 3


def get_page_url(word):
    return f"{PAGE}{urllib.parse.quote(word)}#English"


def clean_text(markup):
    text = re.sub(r"<style.*?</style>|<[^>]+>", "", markup, flags=re.DOTALL)
    return " ".join(html.unescape(text).split())


def format_definitions(entries):
    lines = []
    for entry in entries:
        senses = [clean_text(sense["definition"]) for sense in entry["definitions"]]
        senses = [sense for sense in senses if sense][:MAXIMUM_SENSES]
        lines += [f"{entry['partOfSpeech'].lower()}: {sense}" for sense in senses]
    return lines


def fetch_definitions(word):
    request = urllib.request.Request(API + urllib.parse.quote(word), headers={"User-Agent": "wordlist-rerank/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            entries = json.load(response).get("en", [])
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return ["No Wiktionary entry."]
        raise
    return format_definitions(entries) or ["Wiktionary has no English entry."]
