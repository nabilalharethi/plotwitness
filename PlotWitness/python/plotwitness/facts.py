"""Audit structured answers against curator-provided gold facts and source IDs."""

import argparse, json, sys, unicodedata
from collections import Counter
from pathlib import Path

LIMIT = 8_000_000
KINDS = ("supported", "citation", "mismatch", "unanswerable", "abstained", "missed")
PASS = {"supported", "abstained"}


def text(v):
    if not isinstance(v, str) or not v.strip() or len(v) > 8000 or "\x00" in v:
        raise ValueError("Expected a non-empty string of at most 8000 characters")
    return unicodedata.normalize("NFC", v.strip())


def classify(row, side):
    prediction = row[side]
    if not isinstance(prediction, dict) or set(prediction) != {"answer", "cite"}:
        raise ValueError("Both runs need answer and cite strings")
    a, c = text(prediction["answer"]), text(prediction["cite"])
    if a == "UNKNOWN":
        if row["accepted"]:
            return "missed"
        return "abstained" if c == "NONE" else "citation"
    if not row["accepted"]:
        return "unanswerable"
    if a not in row["accepted"]:
        return "mismatch"
    return "supported" if c in row["evidence"] else "citation"


def audit(rows):
    if not isinstance(rows, list) or not 1 <= len(rows) <= 5000:
        raise ValueError("Supply 1 to 5,000 paired cases")
    seen = set()
    out = []

    def group(part):
        s = {"n": len(part), "gains": 0, "losses": 0}
        for side in ("before", "after"):
            counts = Counter(r[side] for r in part)
            s[side] = {k: counts[k] for k in KINDS}
            s[side]["pass"] = sum(counts[k] for k in PASS)
        for r in part:
            a, b = (r[k] in PASS for k in ("before", "after"))
            s["gains"] += int(b and not a)
            s["losses"] += int(a and not b)
        return s

    by = {}
    for i, r in enumerate(rows, 1):
        try:
            if not isinstance(r, dict):
                raise ValueError("Case must be an object")
            key = text(r["language"]), text(r["id"])
            if key in seen:
                raise ValueError("Duplicate language and ID")
            seen.add(key)
            text(r["question"])
            src = r["sources"]
            if not isinstance(src, dict) or not src or len(src) > 100:
                raise ValueError("Expected 1 to 100 source lines")
            for k, v in src.items():
                if text(k) != k or k == "NONE":
                    raise ValueError("Invalid source ID")
                text(v)
            for k in ("accepted", "evidence"):
                if (
                    not isinstance(r[k], list)
                    or any(text(v) != v for v in r[k])
                    or len(set(r[k])) != len(r[k])
                ):
                    raise ValueError("Use arrays of unique, normalized strings")
            if (
                "UNKNOWN" in r["accepted"]
                or bool(r["accepted"]) != bool(r["evidence"])
                or not set(r["evidence"]) <= src.keys()
            ):
                raise ValueError("Invalid answer key or evidence ID")
            result = {
                "id": key[1],
                "language": key[0],
                "before": classify(r, "before"),
                "after": classify(r, "after"),
            }
            out.append(result)
            by.setdefault(key[0], []).append(result)
        except (KeyError, ValueError) as e:
            raise ValueError(f"Case {i}: {e}") from e
    return {
        "summary": group(out),
        "languages": {k: group(v) for k, v in by.items()},
        "outcomes": out,
    }


def render(rows, demo=False):
    audit(rows)
    template = Path(__file__).with_name("facts.html").read_text(encoding="utf-8")
    payload = json.dumps(
        {"demo": demo, "rows": rows}, ensure_ascii=False, allow_nan=False
    ).replace("<", "\\u003c")
    def resource(name):
        return Path(__file__).with_name(name).read_text(encoding="utf-8")

    template = template.replace("/*DRAFT_STORE*/", resource("draft-store.js"))
    template = template.replace("%%STUDY%%", resource("study.json").replace("<", "\\u003c"))
    return template.replace("%%FACTS%%", payload)


def main(args=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path)
    p.add_argument("--out", type=Path)
    for name in ("losses", "unsupported", "citation-errors"):
        p.add_argument("--max-" + name, type=int)
    o = p.parse_args(args)
    try:
        if o.input.stat().st_size > LIMIT:
            raise ValueError("Input exceeds 8 MB")
        rows = json.loads(o.input.read_text(encoding="utf-8-sig"))
        result = audit(rows)
        s = result["summary"]
        failures = []
        for name, value, cap in (
            ("losses", s["losses"], o.max_losses),
            ("unsupported", s["after"]["unanswerable"], o.max_unsupported),
            ("citation_errors", s["after"]["citation"], o.max_citation_errors),
        ):
            if cap is None:
                continue
            if cap < 0:
                raise ValueError("Limits must be nonnegative")
            if value > cap:
                failures.append(dict(rule=name, actual=value, limit=cap))
        result["failures"] = failures
        if o.out:
            if o.out.suffix not in (".html", ".json"):
                raise ValueError("Choose .html or .json")
            data = (
                render(rows)
                if o.out.suffix == ".html"
                else json.dumps(result, ensure_ascii=False, indent=2)
            )
            with o.out.open("x", encoding="utf-8") as f:
                f.write(data)
        print(json.dumps({"summary": s, "failures": failures}, indent=2))
        return 1 if failures else 0
    except (OSError, ValueError, TypeError, RecursionError) as e:
        print("PlotWitness error:", e, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
