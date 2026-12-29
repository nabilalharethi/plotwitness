"""Reproduce the 16-language report and source-level paired tests with the SDK."""

import csv
import json
from dataclasses import replace
from pathlib import Path

from plotwitness import Run, compare

root = Path(__file__).resolve().parents[1]
folder = root / "examples/world"


def build():
    data = json.loads((folder / "questions.json").read_text(encoding="utf8"))
    questions = data["English"]
    blocks = {
        f"B{i:03}": f"P{q[0] + 1:03}" for i, q in enumerate(questions["questions"], 1)
    }
    with (folder / "blocks.csv").open("w", encoding="utf8", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["id", "block"])
        writer.writerows(blocks.items())

    def annotated(row):
        group = data[row.language]
        link, _, passage, question, *answers = group["questions"][int(row.id[1:]) - 1]
        text = (
            question + "\n" + "\n".join(f"{i}. {a}" for i, a in enumerate(answers, 1))
        )
        text += "\n\n" + group["passages"][passage] + "\n" + group["links"][link]
        return replace(row, text=text)

    a = Run.read(folder / "mini.csv", blocks=blocks)
    report = compare(
        Run((annotated(row) for row in a.rows), "MiniLM"),
        Run.read(folder / "e5.csv", "E5-small", blocks=blocks),
    )
    assert report.overall["blocks"] == 488 and report.overall["n"] == 14400
    study = json.loads((folder / "study.json").read_text(encoding="utf8"))
    for s in report.slices + [report.overall]:
        match = (
            study["languages"][s["language"]] if "language" in s else study["overall"]
        )
        assert all(s[k] == match[k] for k in ("losses", "gains", "a", "b"))
    report.write_json(folder / "paired.json")
    attribution = (root / "NOTICE").read_text(encoding="utf8")
    attribution = attribution[
        attribution.index("Belebele test data") : attribution.index("The same CC BY-SA")
    ]
    attribution += "Here, 16 language variants are aligned by source question. Answers are numbered, with model predictions added. CC BY-SA 4.0 applies to the adapted benchmark content."
    report.write_html(
        root / "reports/paired.html", include_text=True, notice=attribution
    )
    print(report.overall)
    print(
        "Below .05 after Holm",
        [
            (s["language"], round(s["p_holm"], 5))
            for s in report.slices
            if s["p_holm"] < 0.05
        ],
    )


if __name__ == "__main__":
    build()
