"""Descriptive within-participant summaries for complete English task sessions."""

import argparse, json, statistics, sys
from pathlib import Path

KEYS = [
    ("A1", "Accept", "Accept"),
    ("A2", "Reject", "Accept"),
    ("A3", "Reject", "Reject"),
    ("A4", "Accept", "Reject"),
    ("B1", "Reject", "Reject"),
    ("B2", "Accept", "Reject"),
    ("B3", "Accept", "Accept"),
    ("B4", "Reject", "Accept"),
]


def summarize(record):
    g = record["group"]
    if (
        record.get("format") != "plotwitness/trial-1"
        or type(g) != int
        or not 1 <= g <= 4
        or len(record["trials"]) != 8
    ):
        raise ValueError("Expected complete study session")
    out = {}
    for i, r in enumerate(record["trials"]):
        id, answer, advice = KEYS[(i + (4 if g > 2 else 0)) % 8]
        mode = ["Plain", "Linked"][(i // 4 + g - 1) % 2]
        if (
            (r["id"], r["mode"]) != (id, mode)
            or r["decision"] not in ("Accept", "Reject")
            or r["confidence"] not in ("Low", "Medium", "High")
            or type(r["ms"]) != int
            or r["ms"] < 0
            or type(r["interrupted"]) != bool
        ):
            raise ValueError(f"Bad trial {i + 1}")
        v = out.setdefault(
            mode,
            dict(
                correct=0,
                bad_advice_followed=0,
                good_advice_rejected=0,
                high_confidence_errors=0,
                interrupted=0,
                times=[],
            ),
        )
        correct = r["decision"] == answer
        v["correct"] += correct
        v["bad_advice_followed"] += not correct and advice != answer
        v["good_advice_rejected"] += not correct and advice == answer
        v["high_confidence_errors"] += not correct and r["confidence"] == "High"
        v["interrupted"] += r["interrupted"]
        if not r["interrupted"]:
            v["times"].append(r["ms"])
    for v in out.values():
        times = v.pop("times")
        v["median_uninterrupted_ms"] = statistics.median(times) if times else None
    return dict(group=g, **out)


def aggregate(records):
    if not records:
        raise ValueError("No complete sessions")
    diffs = [(s["Linked"]["correct"] - s["Plain"]["correct"]) * 25 for s in records]
    return dict(
        sessions=len(records),
        group_counts=[sum(s["group"] == i for s in records) for i in range(1, 5)],
        mean_paired_difference_pp=statistics.mean(diffs),
        paired_differences_pp=diffs,
        descriptive_only=True,
        results=records,
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("files", type=Path, nargs="+")
    try:
        paths = p.parse_args().files
        if len(set(p.resolve() for p in paths)) != len(paths):
            raise ValueError("Duplicate input path")
        print(
            json.dumps(
                aggregate(
                    [
                        summarize(json.loads(p.read_text(encoding="utf-8-sig")))
                        for p in paths
                    ]
                ),
                indent=2,
            )
        )
    except (ValueError, TypeError, KeyError, OSError) as exc:
        sys.exit(f"Invalid export: {exc}")
