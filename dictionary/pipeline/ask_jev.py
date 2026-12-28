# /// script
# requires-python = ">=3.13"
# dependencies = ["typesafe-sdk==0.7.6"]
# ///

import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from itertools import batched

from tables import DATA, EVIDENCE_PATH, read_table
from typesafe_sdk import Choice, RetryPolicy, TypeSafeClient, TypeSafeError

MODEL = "jev-1.16.0"
DOLLARS_PER_MILLION_TOKENS = 0.042
MAXIMUM_DOLLARS = 2.0
MAXIMUM_FAILED_SHARE = 0.2
WORKERS = 32
BATCH_SIZE = 1000
ANSWERS_PATH = DATA / "jev_score.tsv"
REVEAL = {
    "of_course": "Oh, of course! I know that word.",
    "nice_one": "Ooh, nice one. What a good word.",
    "i_suppose": "I suppose that is a word, but I would never have thought of it.",
    "not_a_word": "That is not a word!",
}
REVEAL_QUESTION = (
    "A word game is being played by ordinary adults, who find words in a grid of letters. "
    "The game is over and the missed words are shown. What does a player say on seeing the word in `word`?"
)
QUESTIONS = {
    "reveal": Choice(instructions=REVEAL_QUESTION, criteria=REVEAL),
    "reveal_reversed": Choice(instructions=REVEAL_QUESTION, criteria=dict(reversed(REVEAL.items()))),
}


def list_unasked_roots():
    answered = {row["word"] for row in read_table(ANSWERS_PATH)} if ANSWERS_PATH.exists() else set()
    evidence = read_table(EVIDENCE_PATH)
    roots = [row["word"] for row in evidence if row["is_accepted"] == "yes" and not row["base"]]
    return [word for word in roots if word not in answered]


def ask_reveal(client, word):
    try:
        response = client.system_one(state={"word": word}, questions=QUESTIONS)
    except TypeSafeError as error:
        return word, None, error
    first, second = (response.choices[name].probabilities for name in QUESTIONS)
    numbers = [f"{(first[name] + second[name]) / 2:.3f}" for name in REVEAL]
    return "\t".join([word, *numbers]), response.usage.input_tokens, None


def save_lines(lines):
    is_new = not ANSWERS_PATH.exists()
    with ANSWERS_PATH.open("a", encoding="utf-8") as file:
        if is_new:
            file.write("\t".join(["word", *REVEAL]) + "\n")
        file.writelines(f"{line}\n" for line in lines)


def main():
    if not os.environ.get("TYPESAFE_API_KEY"):
        sys.exit("Set TYPESAFE_API_KEY first.")
    words = list_unasked_roots()[: int(sys.argv[1]) if len(sys.argv) > 1 else None]
    print(f"{len(words):,} words to ask about", flush=True)
    started = time.monotonic()
    tokens = saved = 0
    with (
        TypeSafeClient(model=MODEL, retry=RetryPolicy(max_retries=8, backoff_max=20.0)) as client,
        ThreadPoolExecutor(WORKERS) as executor,
    ):
        for batch in batched(words, BATCH_SIZE):
            answers = list(executor.map(lambda word: ask_reveal(client, word), batch))
            good = [(line, count) for line, count, error in answers if error is None]
            errors = [error for _, _, error in answers if error is not None]
            save_lines(line for line, _ in good)
            saved += len(good)
            tokens += sum(count for _, count in good)
            dollars = tokens / 1_000_000 * DOLLARS_PER_MILLION_TOKENS
            rate = saved / (time.monotonic() - started)
            print(f"{saved:,} saved, {len(errors)} failed, ${dollars:.3f}, {rate:.0f} words a second", flush=True)
            if len(errors) > len(batch) * MAXIMUM_FAILED_SHARE:
                sys.exit(f"Stopped, too many failures: {errors[0]}")
            if dollars > MAXIMUM_DOLLARS:
                sys.exit(f"Stopped at the ${MAXIMUM_DOLLARS:.2f} limit.")


if __name__ == "__main__":
    main()
