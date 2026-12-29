"""Local experiment history and model execution."""

import argparse
import csv
import json
import sqlite3
import sys
from pathlib import Path
from .adapters import HuggingFace, Ollama
from .core import Run, Case, Policy, evaluate
from .history import History, demonstration


def read_cases(path):
    cases = []
    with path.open(encoding="utf-8-sig") as src:
        for i, line in enumerate(src, 1):
            if not line.strip():
                continue
            record = json.loads(line)
            if (
                not isinstance(record, dict)
                or not isinstance(record.get("choices"), list)
                or len(record["choices"]) != 4
            ):
                raise ValueError(f"Expected a case with four choices on line {i}")
            if str(record.get("expected")) not in list("1234"):
                raise ValueError(f"Expected answer position 1 to 4 on line {i}")
            cases.append(Case(**record))
            if len(cases) > 20000:
                raise ValueError("Too many cases")
    if not cases:
        raise ValueError("No cases")
    # Validate labels and unique item keys before model loading.
    evaluate(cases, lambda _: 1)
    return cases


def main(args=None):
    cli = argparse.ArgumentParser(prog="plotwitness-lab", description=__doc__)
    commands = cli.add_subparsers(dest="action", required=True)
    for name in ("demo", "add", "run", "list", "export", "check"):
        sub = commands.add_parser(name)
        sub.add_argument("--db", type=Path, default=Path("runs.sqlite3"))
        sub.add_argument(
            "--series", default="Support demo" if name == "demo" else "default"
        )
        if name in ("demo", "export"):
            sub.add_argument(
                "--out",
                type=Path,
                required=name == "export",
                default=Path("history.html"),
            )
        if name == "export":
            sub.add_argument("--names", nargs="+")
        if name in ("add", "run"):
            sub.add_argument("input", type=Path)
            sub.add_argument("--name", required=True)
        if name == "run":
            group = sub.add_mutually_exclusive_group(required=True)
            group.add_argument("--hf", type=Path)
            group.add_argument("--ollama")
            sub.add_argument("--port", default=11434, type=int)
            sub.add_argument("--threads", default=4, type=int)
        if name == "check":
            sub.add_argument("--base", required=True)
            sub.add_argument("--candidate", required=True)
            sub.add_argument("--max-losses", type=int)
            sub.add_argument("--max-drop-pp", type=float)
            sub.add_argument("--max-slice-drop-pp", type=float)
            sub.add_argument("--min-slice-size", type=int, default=1)
    opts = cli.parse_args(args)
    try:
        if opts.action in ("list", "export", "check") and not opts.db.is_file():
            raise ValueError("Experiment database does not exist")
        if opts.action == "demo":
            if (
                opts.out.exists()
                or opts.out.suffix not in (".html", ".json")
                or opts.out.resolve() == opts.db.resolve()
            ):
                raise ValueError("Supply a new .html or .json demo path")
        if opts.action in ("add", "run") and (
            not opts.input.is_file() or opts.input.resolve() == opts.db.resolve()
        ):
            raise ValueError("Input file missing or points to database")
        store = History(opts.db)
        series = opts.series
        if opts.action == "demo":
            store.record_many(series, demonstration(), source="synthetic")
            store.export(series, opts.out)
            print(f"Open {opts.out} to inspect three synthetic versions")
        elif opts.action == "export":
            store.export(series, opts.out, names=opts.names)
            print(f"Saved {opts.out} with case-level results")
        elif opts.action == "list":
            print(json.dumps(store.runs(series), indent=2))
        elif opts.action == "add":
            store.record(series, Run.read(opts.input, opts.name), source="CSV")
            print("Recorded", opts.name)
        elif opts.action == "run":
            cases = read_cases(opts.input)
            if any(r["name"] == opts.name.strip() for r in store.runs(series)):
                raise ValueError("Run name already exists")
            adapter = (
                HuggingFace(opts.hf, threads=opts.threads)
                if opts.hf
                else Ollama(opts.ollama, port=opts.port)
            )
            result = evaluate(cases, adapter, opts.name)
            store.record(series, result, source="Hugging Face" if opts.hf else "Ollama")
            print(f"Recorded {len(result.rows)} predictions for {opts.name}")
        else:
            report = store.compare(
                series,
                opts.base,
                opts.candidate,
                policy=Policy(
                    opts.max_losses,
                    opts.max_drop_pp,
                    opts.max_slice_drop_pp,
                    opts.min_slice_size,
                ),
            )
            print(json.dumps(report.as_dict(), indent=2))
            return 0 if report.passed else 1
        return 0
    except (
        ValueError,
        TypeError,
        RuntimeError,
        ImportError,
        OSError,
        sqlite3.Error,
        csv.Error,
    ) as exc:
        print("PlotWitness error:", exc, file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
