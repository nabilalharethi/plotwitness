"""Local Python adapter for Altair charts or Vega-Lite dictionaries."""

from __future__ import annotations

import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from typing import Any, Sequence

CLI = Path(__file__).resolve().parents[1] / "bin" / "plotwitness.js"


def compare_charts(
    reference: Any,
    candidate: Any,
    *,
    output: str | Path | None = None,
    fields: Sequence[str] = (),
    strict: bool = False,
    max_states: int = 128,
    reduce_rows: bool = True,
    timeout: int = 90,
) -> dict:
    """Compare two charts locally. Check result['status'] for the verdict.

    The output folder, if set, must be new. This adapter needs the rest of the
    repository, Node on PATH and locally installed JavaScript dependencies.
    """
    if isinstance(fields, str) or any(not f or "," in f for f in fields):
        raise ValueError("Provide a sequence of nonempty field names without commas.")
    with TemporaryDirectory(prefix="plotwitness-") as tmp:
        args = ["node", str(CLI)]
        for chart, name in [(reference, "reference"), (candidate, "candidate")]:
            spec = chart if isinstance(chart, dict) else chart.to_dict()
            path = Path(tmp) / (name + ".vl.json")
            path.write_text(json.dumps(spec, allow_nan=False), encoding="utf-8")
            args.append(str(path))
        args.extend(["--max-states", str(max_states), "--json"])
        if output is not None:
            args.extend(["--out", str(Path(output).resolve())])
        if fields:
            args.extend(["--fields", ",".join(fields)])
        if strict:
            args.append("--strict")
        if not reduce_rows:
            args.append("--no-reduce")
        run = subprocess.run(
            args, capture_output=True, encoding="utf-8", timeout=timeout, check=False
        )
        if run.returncode not in (0, 1, 2) or not run.stdout.strip():
            raise RuntimeError(run.stderr.strip() or "PlotWitness did not return JSON.")
        result = json.loads(run.stdout)
        expected = {"match": 0, "different": 1, "inconclusive": 2}
        if expected[result["status"]] != run.returncode:
            raise RuntimeError("PlotWitness returned an unexpected exit status.")
        return result


def assert_same(reference: Any, candidate: Any, **kwargs: Any) -> None:
    """Fail a Python test on an observed difference or incomplete comparison."""
    result = compare_charts(reference, candidate, **kwargs)
    if result["status"] == "inconclusive":
        raise AssertionError(
            f"Inconclusive: {result['checked']}/{result['total']} views checked, "
            f"any marks: {result['nonempty']}"
        )
    if result["status"] == "different":
        state = result["records"][result["first"]]
        raise AssertionError(
            f"Charts differ for {state['values']}. First changes: {state['diff'][:3]}"
        )

