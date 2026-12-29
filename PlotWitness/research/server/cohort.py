"""One protocol per collection. Offline, HTTP and synthetic scoring share the same key."""

import json
import random
import sys
from collections import Counter
from pathlib import Path
from uuid import UUID

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import reviewer

FIELDS = {"format", "protocol", "session_id", "group", "trials"}
TRIAL = {"id", "mode", "decision", "confidence", "ms", "interrupted"}


def validate(record):
    reviewer.summarize(record)
    if record.keys() != FIELDS or record["format"] != "plotwitness/trial-2":
        raise ValueError("Expected a complete trial-2 export")
    if any(t.keys() != TRIAL or t["ms"] > 2**53 - 1 for t in record["trials"]):
        raise ValueError("Unexpected trial field or duration")


def report(records):
    """Return counts only, without individual session IDs, times or ordered responses."""
    pairs = [[0] * 5 for _ in range(5)]
    items = {name: {"Plain": [0, 0], "Linked": [0, 0]} for name, *_ in reviewer.KEYS}
    keys = {name: answer for name, answer, _ in reviewer.KEYS}
    modes = ("Plain", "Linked")
    totals = {mode: Counter() for mode in modes}
    groups = [0] * 4
    for record in records:
        s = reviewer.summarize(record)
        groups[s["group"] - 1] += 1
        pairs[s["Plain"]["correct"]][s["Linked"]["correct"]] += 1
        for mode in modes:
            totals[mode].update(
                {k: v for k, v in s[mode].items() if k != "median_uninterrupted_ms"}
            )
        for t in record["trials"]:
            count = items[t["id"]][t["mode"]]
            count[0] += t["decision"] == keys[t["id"]]
            count[1] += 1
    n = sum(groups)
    diff = (totals["Linked"]["correct"] - totals["Plain"]["correct"]) * 25
    return {
        "protocol": reviewer.PROTOCOL,
        "sessions": n,
        "group_counts": groups,
        "pairs": pairs,
        "totals": totals,
        "items": items,
        "mean_paired_difference_pp": diff / n if n else None,
        "descriptive_only": True,
    }


def simulated():
    """Deterministic UI fixture. No estimates of human performance."""
    rng = random.Random(901)
    for n in range(48):
        group = n % 4 + 1
        trials = []
        ability = rng.uniform(0.32, 0.94)
        for i in range(8):
            name, answer, advice = reviewer.KEYS[(i + 4 * (group > 2)) % 8]
            mode = ("Plain", "Linked")[(group - 1 + i // 4) % 2]
            correct = rng.random() < ability + 0.08 * (mode == "Linked") - 0.09 * (
                answer != advice
            )
            decision = (
                answer if correct else {"Accept": "Reject", "Reject": "Accept"}[answer]
            )
            trials.append(
                {
                    "id": name,
                    "mode": mode,
                    "decision": decision,
                    "ms": rng.randint(800, 8900),
                    "interrupted": rng.random() < 0.05,
                    "confidence": rng.choice(["Low", "Medium", "High"]),
                }
            )
        yield {
            "format": "plotwitness/trial-2",
            "session_id": str(UUID(int=n + 1, version=4)),
            "protocol": reviewer.PROTOCOL,
            "group": group,
            "trials": trials,
        }


if __name__ == "__main__":
    print(json.dumps(dict(report(simulated()), source="simulation"), indent=2))
