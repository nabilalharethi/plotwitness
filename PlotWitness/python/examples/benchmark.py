"""Use your own prediction callable on aligned Belebele translations."""

import argparse
import csv
import json
import re
from pathlib import Path
from plotwitness import Case, Run, Row, compare, evaluate

ROOT = Path(__file__).resolve().parents[2]
WORLD = ROOT / "examples/world"


def load(languages, limit):
    if not 1 <= limit <= 900:
        raise ValueError("Choose 1 to 900 questions per language")
    data = json.loads((WORLD / "questions.json").read_text(encoding="utf8"))
    tags = {
        v["tag"]: v["language"]
        for v in json.loads(
            (ROOT / "integrations/world.json").read_text(encoding="utf8")
        ).values()
    }
    if not set(languages) <= set(tags) or len(set(languages)) != len(languages):
        raise ValueError("Use unique language tags from integrations/world.json")
    with (WORLD / "e5.csv").open(encoding="utf8") as f:
        baseline = {(r["id"], r["language"]): r for r in csv.DictReader(f)}
    cases, reference = [], []
    for tag in languages:
        lang = tags[tag]
        info = data[lang]
        for i, (source, _, passage, question, *choices) in enumerate(
            info["questions"][:limit], 1
        ):
            qid = f"B{i:03}"
            row = baseline[qid, lang]
            block = f"P{source + 1:03}"
            cases.append(
                Case(
                    qid,
                    lang,
                    info["passages"][passage] + "\n\n" + question,
                    row["expected"],
                    block=block,
                    choices=tuple(choices),
                )
            )
            reference.append(
                Row(qid, lang, row["expected"], row["prediction"], block=block)
            )
    return cases, Run(reference, "E5-small")


def overlap(item):
    """Illustrative lexical baseline only. Substitute your own local model here."""
    tokens = lambda text: set(re.findall(r"\w+", text.casefold()))
    context = tokens(item.text)
    return 1 + max(range(4), key=lambda j: len(tokens(item.choices[j]) & context))


def run(predict, name, languages, limit, destination):
    cases, reference = load(languages, limit)
    candidate = evaluate(cases, predict, name)
    if any(row.prediction not in ("1", "2", "3", "4") for row in candidate.rows):
        raise ValueError("Return a 1-based position from 1 to 4")
    report = compare(reference, candidate)
    destination.mkdir(parents=True, exist_ok=False)
    report.write_json(destination / "summary.json")
    report.write_html(destination / "review.html")
    with (destination / "predictions.csv").open(
        "w", encoding="utf8", newline=""
    ) as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(["id", "language", "prediction"])
        writer.writerows((r.id, r.language, r.prediction) for r in candidate.rows)
    print(report.overall)
    return report


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--languages", nargs="+", default=["en", "sv", "ar"])
    cli.add_argument("--limit", type=int, default=10)
    cli.add_argument("--out", type=Path, required=True)
    opt = cli.parse_args()
    run(overlap, "Word overlap", opt.languages, opt.limit, opt.out)
