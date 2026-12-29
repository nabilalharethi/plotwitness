"""Reproduce the paper's order analysis. Run with NumPy 2.3.5 and Python 3.12."""

import csv
import json
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ORDER = ROOT / "examples/order"
study = json.loads((ORDER / "study.json").read_text())
langs = study["languages"]
ids = study["ids"]
rng = np.random.default_rng(20261229)
all_results = {}
by_replicate = []
per_q = {}


def read(variant):
    runs = {}
    with (ORDER / f"{variant}.csv").open(encoding="utf-8") as file:
        for r in csv.DictReader(file):
            key = r["id"], r["language"], int(r["rotation"])
            if key in runs:
                raise ValueError("Duplicate observation")
            runs[key] = [int(r[k]) for k in ("expected", "slot", "answer")]
    assert len(runs) == 4096
    m = np.array([[[runs[q, l, i] for i in range(4)] for l in langs] for q in ids])
    gold, slots, answers = np.moveaxis(m, -1, 0)
    assert (gold == gold[:, :1, :1]).all()
    assert (((slots - 1 + np.arange(4)) % 4) + 1 == answers).all()
    return gold, slots, answers


common_key = None
waves = [study["waves"][k]["ids"] for k in ("pilot", "replication")]
for name in ("mt0-small", "mt0-base"):
    gold, slot, pick = read(name)
    if common_key is None:
        common_key = gold
    assert (gold == common_key).all()
    hit = pick == gold
    changed = np.any(pick != pick[:, :, :1], 2)
    same = np.all(slot == slot[:, :, :1], 2)
    assert not (same & ~changed).any()
    per_q[name] = changed.mean(axis=1)
    records = {}
    for label, selected in zip(("pilot", "replication", "pooled"), waves + [ids]):
        mask = [ids.index(x) for x in selected]
        h = hit[mask]
        c = changed[mask]
        records[label] = dict(
            n=int(c.size),
            changed=int(c.sum()),
            same_letter=int(same[mask].sum()),
            original=int(h[:, :, 0].sum()),
            always=int(h.all(2).sum()),
            ever=int(h.any(2).sum()),
            changed_but_never_correct=int((c & ~h.any(2)).sum()),
            counts_by_layout=h.sum(axis=(0, 1)).tolist(),
            counts_correct_0_to_4=np.bincount(h.sum(2).flatten(), minlength=5).tolist(),
        )
    all_results[name] = records
    assert (
        records["pooled"]["changed"]
        == study["models"][name.replace("mt0", "mT0")]["overall"]["changed"]
    )
# Paired stratified bootstrap. Each sampled item carries 16 aligned languages,
# all its rotations and both models together. The eight strata each hold eight items.
samples = []
for wave in waves:
    for key in range(1, 5):
        candidates = [
            ids.index(i) for i in wave if common_key[ids.index(i), 0, 0] == key
        ]
        assert len(candidates) == 8
        samples.append(rng.choice(candidates, size=(10000, 8), replace=True))
index = np.concatenate(samples, axis=1)


def interval(v, ix):
    values = v[ix].mean(axis=1) * 100
    return [round(float(x), 2) for x in np.percentile(values, [2.5, 97.5])]


for name, values in per_q.items():
    for label, ix in (
        ("pilot", index[:, :32]),
        ("replication", index[:, 32:]),
        ("pooled", index),
    ):
        all_results[name][label]["switch_interval_pct"] = interval(values, ix)
diff = per_q["mt0-small"] - per_q["mt0-base"]
all_results["paired_difference_pp"] = {
    "small_minus_base": round(float(diff.mean() * 100), 2),
    "interval": interval(diff, index),
}
all_results["method"] = {
    "seed": 20261229,
    "draws": 10000,
    "strata": "sample and original correct letter",
    "unit": "question with all languages, models and rotations",
}
(HERE / "order-analysis.json").write_text(
    json.dumps(all_results, indent=2) + "\n", encoding="utf8"
)
with (HERE / "by-question.csv").open("w", encoding="utf-8", newline="") as stream:
    writer = csv.writer(stream, lineterminator="\n")
    writer.writerow(
        ["id", "sample", "correct_position", "mt0_small_changes", "mt0_base_changes"]
    )
    for j, q in enumerate(ids):
        writer.writerow(
            [
                q,
                "pilot" if q in waves[0] else "replication",
                int(common_key[j, 0, 0]),
                *[int(v[j] * 16) for v in per_q.values()],
            ]
        )
for n, vals in all_results.items():
    print(n, vals.get("pooled", vals))
