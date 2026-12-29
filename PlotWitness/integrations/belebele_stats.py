"""Recompute the paired descriptive study from saved predictions. Requires NumPy only."""

import argparse
import csv
import json
from pathlib import Path
import numpy as np

LANGS = ["English", "Swedish", "Arabic"]


def analyze(folder, qa=False, world=False):
    langs = LANGS
    if world:
        meta = json.loads(Path(__file__).with_name("world.json").read_text())
        langs = [entry["language"] for entry in meta.values()]
    src = (
        Path(__file__).resolve().parents[1]
        / "examples"
        / ("world" if world else "belebele")
        if qa
        else folder
    )
    data = json.loads((src / "questions.json").read_text(encoding="utf8"))

    if list(data) != langs:
        raise ValueError("Unexpected language panel or order")
    expected_size = len(langs) * 900

    def read(name):
        with (folder / (name + ".csv")).open(encoding="utf8") as stream:
            rows = list(csv.DictReader(stream))
        index = {(r["language"], r["id"]): r for r in rows}
        if len(index) != expected_size or len(rows) != expected_size:
            raise ValueError(f"Expected {expected_size} distinct items per run.")
        return index

    a, b = (read("mt0-small"), read("mt0-base")) if qa else (read("mini"), read("e5"))
    matched = []
    for lang in langs:
        items = data[lang]
        if len(items["questions"]) != 900 or len(items["links"]) != 488:
            raise ValueError("Unexpected benchmark coverage.")
        matched.append([(items["links"][q[0]], q[1]) for q in items["questions"]])
    if len(set(matched[0])) != 900 or any(seq != matched[0] for seq in matched[1:]):
        raise ValueError("Source questions are not parallel.")
    hits = np.empty((2, 900, len(langs)), dtype=np.int64)
    for i in range(900):
        for j, lang in enumerate(langs):
            key = (lang, f"B{i + 1:03}")
            for position, r in enumerate((a[key], b[key])):
                if r["expected"] != a["English", key[1]]["expected"]:
                    raise ValueError("Different ground truth.")
                scores = np.array([float(r["score" + str(k)]) for k in range(1, 5)])
                if (
                    not np.all(np.isfinite(scores))
                    or int(r["prediction"]) != scores.argmax() + 1
                ):
                    raise ValueError("Score / prediction mismatch.")
                hits[position, i, j] = r["prediction"] == r["expected"]
    diff = hits[1] - hits[0]
    # Sample passages jointly so the two questions sharing a passage and all translations stay together.
    ids = np.unique([p for p, q in matched[0]], return_inverse=True)[1]
    grouped = np.zeros((488, len(langs)), dtype=np.int64)
    np.add.at(grouped, ids, diff)
    counts = np.bincount(ids)
    rng = np.random.default_rng(20261228)
    reps = []
    for _ in range(100):
        sample = rng.integers(0, 488, size=(100, 488))
        reps.append(
            100 * grouped[sample].sum(axis=1) / counts[sample].sum(axis=1)[:, None]
        )
    bootstrap = np.concatenate(reps)
    study = {
        "reference": "mT0-small" if qa else "MiniLM",
        "candidate": "mT0-base" if qa else "E5-small",
        "passages": 488,
        "questions": 900,
        "replicates": 10000,
        "languages": {},
    }

    def stats(x, y, values):
        delta = y - x
        low, high = np.percentile(values, [2.5, 97.5])
        return {
            "pairs": x.size,
            "a": int(x.sum()),
            "b": int(y.sum()),
            "losses": int((delta < 0).sum()),
            "gains": int((delta > 0).sum()),
            "delta": round(float(100 * delta.mean()), 3),
            "ci95": [round(float(low), 3), round(float(high), 3)],
        }

    for j, lang in enumerate(langs):
        study["languages"][lang] = stats(hits[0, :, j], hits[1, :, j], bootstrap[:, j])
    study["overall"] = stats(hits[0], hits[1], bootstrap.mean(axis=1))
    study["opposite"] = int(((diff.max(axis=1) > 0) & (diff.min(axis=1) < 0)).sum())
    study["englishGainOtherLoss"] = int(
        ((diff[:, 0] > 0) & (diff[:, 1:].min(axis=1) < 0)).sum()
    )
    study["bothWrongDifferent"] = sum(
        a[k]["prediction"] != b[k]["prediction"]
        and a[k]["expected"] not in (a[k]["prediction"], b[k]["prediction"])
        for k in a
    )
    return study


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--qa", action="store_true")
    parser.add_argument("--world", action="store_true")
    args = parser.parse_args()
    folder = args.folder
    result = (
        json.dumps(analyze(folder, args.qa, args.world), indent=2, ensure_ascii=False)
        + "\n"
    )
    (folder / "study.json").write_text(result, encoding="utf8")
    print(result)
