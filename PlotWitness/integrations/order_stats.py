"""Recompute the four-layout study using only the CSVs and Python's standard library."""

import argparse
import csv
import json
import math
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODELS = {"mt0-small": "mT0-small", "mt0-base": "mT0-base"}
LANGS = [
    m["language"]
    for m in json.loads(Path(__file__).with_name("world.json").read_text()).values()
]


def rows(path):
    with path.open(encoding="utf8", newline="") as stream:
        return list(csv.DictReader(stream))


def check_run(path, gold, size):
    grouped = {l: {} for l in LANGS}
    for r in rows(path):
        lang, qid = r["language"], r["id"]
        rotation = int(r["rotation"])
        index, answer = int(r["slot"]), int(r["answer"])
        scores = [float(r["score" + letter]) for letter in "ABCD"]
        if (
            not 0 <= rotation <= 3
            or not 1 <= index <= 4
            or answer != (index + rotation - 1) % 4 + 1
        ):
            raise ValueError("Invalid rotation, slot or answer")
        if (
            not all(map(math.isfinite, scores))
            or scores.index(max(scores)) + 1 != index
        ):
            raise ValueError("Invalid logits or slot")
        if gold[qid] != int(r["expected"]):
            raise ValueError("Wrong key")
        group = grouped[lang].setdefault(qid, {})
        if rotation in group:
            raise ValueError("Duplicate rotation")
        group[rotation] = (index, answer)
    ids = sorted(grouped["English"])
    if len(ids) != size or Counter(gold[q] for q in ids) != Counter(
        {k: size // 4 for k in range(1, 5)}
    ):
        raise ValueError("Unequal counts by answer position")
    for lang in LANGS:
        if sorted(grouped[lang]) != ids:
            raise ValueError("Mismatched language coverage")
        if any(set(g) != set(range(4)) for g in grouped[lang].values()):
            raise ValueError("Missing rotation")
    return ids, grouped


def aggregate(items, gold):
    count = Counter()
    for qid, answers in items:
        slots, keys = zip(*(answers[i] for i in range(4)))
        hits = [k == gold[qid] for k in keys]
        count["cases"] += 1
        count["originalCorrect"] += int(hits[0])
        count["allCorrect"] += int(all(hits))
        count["stableWrong"] += int(len(set(keys)) == 1 and not hits[0])
        count["changed"] += int(len(set(keys)) > 1)
        count["sameSlot"] += int(len(set(slots)) == 1)
        count["correctPicks"] += sum(hits)
        count["lost"] += int(hits[0] and not all(hits))
        count["recovered"] += int(not hits[0] and any(hits))
    if count["changed"] + count["stableWrong"] + count["allCorrect"] != count["cases"]:
        raise ValueError("Invalid partition")
    return dict(count)


def analyze(folder, size=32):
    gold = {
        r["id"]: int(r["expected"])
        for r in rows(ROOT / "examples/belebele/mini.csv")
        if r["language"] == "English"
    }
    questions = json.loads(
        (ROOT / "examples/world/questions.json").read_text(encoding="utf8")
    )
    result = {"questions": size, "languages": LANGS, "layouts": 4, "models": {}}
    for stem, name in MODELS.items():
        ids, grouped = check_run(folder / (stem + ".csv"), gold, size)
        if result.setdefault("ids", ids) != ids:
            raise ValueError("Model questions differ")
        for lang in LANGS:
            if (
                len({questions[lang]["questions"][int(q[1:]) - 1][0] for q in ids})
                != size
            ):
                raise ValueError("Duplicate passages")
            for q in ids:
                choices = questions[lang]["questions"][int(q[1:]) - 1][4:]
                if len({s.strip() for s in choices}) != 4:
                    raise ValueError("Ambiguous answer identities")
        # Cross-check the original layout on the three previously evaluated languages.
        original = {
            (r["language"], r["id"]): int(r["prediction"])
            for r in rows(ROOT / "examples/qa" / (stem + ".csv"))
        }
        mismatches = sum(
            grouped[l][q][0][1] != original[l, q] for l in LANGS[:3] for q in ids
        )
        result["models"][name] = {
            "languages": {l: aggregate(grouped[l].items(), gold) for l in LANGS},
            "overall": aggregate(
                (item for l in LANGS for item in grouped[l].items()), gold
            ),
            "replicationDifferences": mismatches,
        }
        # Korean passage B258 has one unknown tokenizer unit in each layout.
        # Remove the entire aligned ID in a sensitivity check, not only Korean.
        if "B258" in ids:
            result["models"][name]["withoutB258"] = aggregate(
                (
                    item
                    for l in LANGS
                    for item in grouped[l].items()
                    if item[0] != "B258"
                ),
                gold,
            )
    return result


def combine(folder):
    waves = {k: analyze(folder / k) for k in ("pilot", "replication")}
    ids = {qid for w in waves.values() for qid in w["ids"]}
    if len(ids) != 64:
        raise ValueError("Samples not disjoint")
    # Keep both original panels frozen and reconstruct their pooled CSVs.
    for stem in MODELS:
        files = [folder / k / (stem + ".csv") for k in waves]
        lines = [p.read_text(encoding="utf8").splitlines() for p in files]
        if lines[0][0] != lines[1][0]:
            raise ValueError("Schemas differ")
        (folder / (stem + ".csv")).write_bytes(
            ("\n".join(lines[0] + lines[1][1:]) + "\n").encode()
        )
    result = analyze(folder, 64)
    result["waves"] = waves
    for name in MODELS.values():
        for key, value in result["models"][name]["overall"].items():
            if value != sum(w["models"][name]["overall"][key] for w in waves.values()):
                raise ValueError("Inconsistent totals")
    return result


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("folder", type=Path)
    folder = p.parse_args().folder
    result = combine(folder)
    (folder / "study.json").write_text(
        json.dumps(result, indent=2) + "\n", encoding="utf8"
    )
    for k, v in result["models"].items():
        print(k, v["overall"], "replication differences", v["replicationDifferences"])
