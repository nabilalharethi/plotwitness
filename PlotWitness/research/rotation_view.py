"""Show the paired item transitions behind two equal counts, with stable answer IDs."""

import csv, json
from pathlib import Path
from plotwitness.history import render

here = Path(__file__).resolve().parent
folder = here.parent / "examples/order"
demo = json.loads((folder / "history.json").read_text(encoding="utf8"))
for model in ["mt0-small", "mt0-base"]:
    lookup = {}
    with (folder / (model + ".csv")).open(encoding="utf8") as f:
        for record in csv.DictReader(f):
            key = record["id"], record["language"]
            lookup[key, int(record["rotation"])] = record["answer"]
    rows = [
        [q, lang, "Reading", key, *[lookup[(q, lang), i] for i in range(4)]]
        for q, lang, _, key, *rest in demo["rows"]
    ]
    for j in (1, 2, 3):
        losses = sum(r[4] == r[3] != r[4 + j] for r in rows)
        gains = sum(r[4] != r[3] == r[4 + j] for r in rows)
        changed = sum(r[4] != r[4 + j] for r in rows)
        print(model, "layout 1 vs", j + 1, losses, gains, changed)
    if model == "mt0-small":
        assert (losses, gains, changed) == (258, 258, 967)
        payload = dict(
            demo,
            series="mT0-small · Same score, different answers",
            rows=rows,
            note="Each layout uses the same four answers in a different order. Layouts 1 and 4 both scored 277 out of 1,024. Choose Changed label to see the 967 cases where the selected answer differed.",
            versions=[
                dict(
                    name=f"Layout {i + 1}",
                    source=f"Order · {order}",
                    total=1024,
                    correct=sum(r[3] == r[4 + i] for r in rows),
                )
                for i, order in enumerate(["1234", "2341", "3412", "4123"])
            ],
        )
        for ext in ("json", "html"):
            (here / ("same-score." + ext)).write_text(
                render(payload, html=ext == "html"), encoding="utf8"
            )
