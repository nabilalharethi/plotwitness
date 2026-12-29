"""Descriptive within-participant summaries for complete English task sessions."""

import argparse, json, statistics, sys
from pathlib import Path

from uuid import UUID

BANK = json.loads(
    (Path(__file__).resolve().parents[1] / "python/plotwitness/study.json")
    .read_text(encoding="utf-8")
)
PROTOCOL = BANK["protocol"]
KEYS = [
    (item[0], "Accept" if item[7] else "Reject", item[6])
    for item in BANK["items"]
]


def validate_header(record):
    if not isinstance(record, dict) or not isinstance(record.get("trials"), list):
        raise ValueError("Expected a study session with a trials array")
    kind = record.get("format")
    if kind == "plotwitness/trial-1":
        if PROTOCOL != "pw-citations-en-1" or "session_id" in record or "protocol" in record:
            raise ValueError("Incompatible legacy study export")
    elif kind == "plotwitness/trial-2":
        if record.get("protocol") != PROTOCOL:
            raise ValueError("Unsupported study protocol")
        sid = record.get("session_id")
        if not isinstance(sid, str) or str(UUID(sid)) != sid or UUID(sid).version != 4:
            raise ValueError("Expected a random session UUID")
    else:
        raise ValueError("Unknown study format")


def summarize(record):
    validate_header(record)
    g = record.get("group")
    if (
        type(g) != int
        or not 1 <= g <= 4
        or len(record["trials"]) != 8
    ):
        raise ValueError("Expected complete study session")
    out = {}
    for i, r in enumerate(record["trials"]):
        if not isinstance(r, dict) or not {"id", "mode", "decision", "confidence", "ms", "interrupted"} <= r.keys():
            raise ValueError(f"Incomplete trial {i + 1}")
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


def analyze(sessions):
    """Check identity before reducing sessions to anonymous summaries."""
    seen_ids, legacy, modern = set(), set(), set()
    summaries = []
    for record in sessions:
        summary = summarize(record)
        sid = record.get("session_id")
        # Old exports have no ID. Compare normalized trial values, ignoring
        # filenames, indentation, extra metadata and JSON object order.
        signature = (
            record["group"],
            tuple(
                tuple(row[k] for k in ("id", "mode", "decision", "confidence", "ms", "interrupted"))
                for row in record["trials"]
            ),
        )
        if sid is not None:
            if sid in seen_ids:
                raise ValueError("Duplicate session ID. Include one export per session.")
            seen_ids.add(sid)
            modern.add(signature)
        if signature in legacy or (sid is None and signature in modern):
            raise ValueError("Duplicate legacy session. Check the original files.")
        if sid is None:
            legacy.add(signature)
        summaries.append(summary)
    return dict(aggregate(summaries), protocol=PROTOCOL, legacy_sessions=len(legacy))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("files", type=Path, nargs="+")
    try:
        paths = p.parse_args().files
        if len(set(p.resolve() for p in paths)) != len(paths):
            raise ValueError("Duplicate input path")
        result = analyze(json.loads(p.read_text(encoding="utf-8-sig")) for p in paths)
        print(json.dumps(result, indent=2))
    except (ValueError, TypeError, KeyError, OSError) as exc:
        sys.exit(f"Invalid export: {exc}")
