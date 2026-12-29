"""Flag exact repeated options, and compare the full scores with a complete-case sensitivity check."""

from pathlib import Path
import csv
import json
import argparse


def scan(folder):
    data = json.loads((folder / "questions.json").read_text(encoding="utf8"))
    findings = []
    seen = set()
    for lang, d in data.items():
        for i, q in enumerate(d["questions"], 1):
            values = [a.strip() for a in q[4:]]
            identical = [
                [j + 1, k + 1]
                for j in range(len(values))
                for k in range(j + 1, len(values))
                if values[j] == values[k]
            ]
            if identical:
                key = f"B{i:03}"
                findings.append(
                    {
                        "language": lang,
                        "id": key,
                        "positions": identical,
                        "source": d["links"][q[0]],
                        "question_number": q[1],
                    }
                )
                seen.add(key)
    out = {
        "questionIDs": sorted(seen),
        "languages": len(data),
        "affectedItems": len(findings),
        "findings": findings,
        "sensitivity": {},
    }
    for model in ["mini", "e5"]:
        with (folder / (model + ".csv")).open(encoding="utf8") as stream:
            rows = list(csv.DictReader(stream))
        gold = {(r["id"], r["language"]): int(r["expected"]) for r in rows}
        if len(gold) != 900 * len(data) or len(rows) != len(gold):
            raise ValueError("Incomplete run")
        for d in findings:
            value = gold[(d["id"], d["language"])]
            if d.setdefault("expected", value) != value:
                raise ValueError("Key mismatch")
            d["keyRepeated"] = any(value in pair for pair in d["positions"])
        filtered = [r for r in rows if r["id"] not in seen]

        def counts(items):
            return {
                "correct": sum(r["expected"] == r["prediction"] for r in items),
                "total": len(items),
            }

        out["sensitivity"][model] = {
            "all": counts(rows),
            "excludingRepeated": counts(filtered),
        }
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    folder = parser.parse_args().folder
    result = scan(folder)
    (folder / "repeated.json").write_text(
        json.dumps(result, indent=2) + "\n", encoding="utf8"
    )
    print(result["questionIDs"], result["affectedItems"], result["sensitivity"])
