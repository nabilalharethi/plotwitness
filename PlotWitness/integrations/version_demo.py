"""Generate a deterministic four-model comparison from measured, aligned outputs."""

import csv, json
from pathlib import Path
from plotwitness.history import render

ROOT = Path(__file__).resolve().parents[1]


def demo():
    order = ROOT / "examples/order"
    info = json.loads((order / "study.json").read_text())

    def table(path):
        with path.open(encoding="utf-8-sig") as f:
            return {
                (r["id"], r["language"]): (
                    r["expected"],
                    r.get("prediction", r.get("answer")),
                )
                for r in csv.DictReader(f)
                if r.get("rotation", "0") == "0" and r["id"] in info["ids"]
            }

    runs = [table(ROOT / "examples/world" / f) for f in ("mini.csv", "e5.csv")] + [
        table(order / f) for f in ("mt0-small.csv", "mt0-base.csv")
    ]
    assert all(len(x) == 1024 for x in runs)
    rows = []
    for q in info["ids"]:
        for lang in info["languages"]:
            vals = [r[q, lang] for r in runs]
            if len({v[0] for v in vals}) != 1:
                raise ValueError("Key mismatch")
            rows.append([q, lang, "Reading", vals[0][0], *[x[1] for x in vals]])
    versions = [
        {
            "name": name,
            "source": method,
            "correct": sum(r[4 + j] == r[3] for r in rows),
            "total": len(rows),
        }
        for j, (name, method) in enumerate(
            zip(
                ["MiniLM", "E5-small", "mT0-small", "mT0-base"],
                ["Retrieval", "Retrieval", "Letter logits", "Letter logits"],
            )
        )
    ]
    return {
        "series": "Belebele · Original answer order",
        "versions": versions,
        "rows": rows,
        "format": "plotwitness/history-1",
        "note": "64 questions × 16 languages. The two encoders rank answers. Both mT0 models score letters. Columns are comparison choices, not a training timeline.",
        "credits": "Adapted from Bandarkar et al., Belebele (ACL 2024), CC BY-SA 4.0. Original source at https://huggingface.co/datasets/facebook/belebele . Shared IDs and model scores added. https://creativecommons.org/licenses/by-sa/4.0/",
    }


if __name__ == "__main__":
    payload = demo()
    (ROOT / "examples/order/history.json").write_text(
        render(payload, html=False), encoding="utf8"
    )
    print(payload["versions"])
