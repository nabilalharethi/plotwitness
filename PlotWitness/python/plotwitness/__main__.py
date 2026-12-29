"""Private command-line runner. No network, no remote access or uploads."""

import argparse
import csv
import sys
from pathlib import Path

from . import Policy, __version__, compare_files


def main(args=None):
    parser = argparse.ArgumentParser(
        prog="plotwitness-eval",
        description="Test paired predictions with exact blocked permutations.",
    )
    parser.add_argument("--version", action="version", version=__version__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument(
        "--blocks", type=Path, help="CSV with id,block mapping for related observations"
    )
    parser.add_argument("--max-losses", type=int)
    parser.add_argument("--max-drop-pp", type=float)
    parser.add_argument("--max-slice-drop-pp", type=float)
    parser.add_argument("--min-slice-size", type=int, default=1)
    parser.add_argument(
        "--json",
        type=Path,
        help="Aggregate metrics and decisions, without individual rows",
    )
    parser.add_argument(
        "--html",
        type=Path,
        help="Private interactive report containing IDs and answer labels",
    )
    opts = parser.parse_args(args)
    try:
        paths = [
            p.resolve() for p in (opts.reference, opts.candidate, opts.blocks) if p
        ]
        for out in (opts.json, opts.html):
            if out is not None:
                if out.resolve() in paths:
                    raise ValueError(
                        "Output paths must differ from inputs and one another"
                    )
                paths.append(out.resolve())
        policy = Policy(
            opts.max_losses,
            opts.max_drop_pp,
            opts.max_slice_drop_pp,
            opts.min_slice_size,
        )
        blocks = None
        if opts.blocks is not None:
            blocks = {}
            with opts.blocks.open(encoding="utf-8-sig", newline="") as src:
                it = csv.reader(src, strict=True)
                if next(it, []) != ["id", "block"]:
                    raise ValueError("Expected id,block")
                for key, block in it:
                    if key.strip() in blocks:
                        raise ValueError("Duplicate block mapping")
                    blocks[key.strip()] = block.strip()
        report = compare_files(
            opts.reference, opts.candidate, policy=policy, blocks=blocks
        )
        if opts.json:
            report.write_json(opts.json)
        if opts.html:
            report.write_html(opts.html)
    except (ValueError, OSError, csv.Error) as e:
        print("PlotWitness input error:", e, file=sys.stderr)
        return 2
    o = report.overall
    verdict = (
        "REVIEW"
        if not report.passed
        else "PASS"
        if policy != Policy()
        and any(
            x is not None
            for x in (opts.max_losses, opts.max_drop_pp, opts.max_slice_drop_pp)
        )
        else "REPORT"
    )
    print(
        f"{verdict} | {o['n']} pairs in {o['blocks']} blocks | +{o['gains']} gains, {o['losses']} losses | {o['delta_pp']:+.2f} pp | p={o['p']:.4g}"
    )
    for f in report.failures:
        scope = f" ({f['language']} / {f['task']})" if "language" in f else ""
        print(
            f"Exceeded {f['rule']}{scope}: {f['actual']:.5g} > {getattr(policy, f['rule'])}"
        )
    return 0 if report.passed else 1


if __name__ == "__main__":
    sys.exit(main())
