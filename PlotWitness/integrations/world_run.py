"""Reproduce the 16-language parallel ranking study with pinned inputs."""

import argparse
import csv
import json
from pathlib import Path
import time
import numpy as np
import belebele_run as baseline

ROOT = Path(__file__).resolve().parents[1]
META = json.loads(Path(__file__).with_name("world.json").read_text())
NAMES = [v["language"] for v in META.values()]


def world(cache, offline):
    old = baseline.LANGS
    try:
        baseline.LANGS = {k: (v["language"], v["sha256"]) for k, v in META.items()}
        return baseline.load(cache, offline)
    finally:
        baseline.LANGS = old


def evidence(data):
    result = {}
    for lang, items in data.items():
        links = list(dict.fromkeys(r["link"] for r in items))
        passages = list(dict.fromkeys(r["flores_passage"] for r in items))
        result[lang] = {
            "links": links,
            "passages": passages,
            "questions": [
                [
                    links.index(r["link"]),
                    r["question_number"],
                    passages.index(r["flores_passage"]),
                    r["question"],
                    *[r[f"mc_answer{i}"] for i in range(1, 5)],
                ]
                for r in items
            ],
        }
    return result


def run(args):
    started = time.monotonic()
    data = world(args.cache, args.offline)
    args.out.mkdir(exist_ok=True, parents=True)
    records = evidence(data)
    original = json.loads(
        (ROOT / "examples/belebele/questions.json").read_text(encoding="utf8")
    )
    if any(records[l] != original[l] for l in original):
        raise ValueError("Study alignment differs")
    (args.out / "questions.json").write_text(
        json.dumps(records, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf8",
    )
    for model in baseline.MODELS:
        encode = baseline.encoder(
            args.model_cache or args.cache, model, args.threads, args.offline
        )
        with (args.out / (model + ".csv")).open("x", encoding="utf8", newline="") as f:
            writer = csv.writer(f, lineterminator="\n")
            if args.reuse:
                f.write(
                    (ROOT / "examples/belebele" / (model + ".csv")).read_text(
                        encoding="utf8"
                    )
                )
            else:
                writer.writerow(
                    [
                        "id",
                        "language",
                        "expected",
                        "prediction",
                        "score1",
                        "score2",
                        "score3",
                        "score4",
                    ]
                )
            for lang, items in data.items():
                if args.reuse and lang in original:
                    continue
                print(model, lang, round(time.monotonic() - started, 1), flush=True)
                scores = baseline.rank(items, model, encode)
                for j, (r, s) in enumerate(zip(items, scores), start=1):
                    writer.writerow(
                        [
                            f"B{j:03}",
                            lang,
                            r["correct_answer_num"],
                            int(np.argmax(s)) + 1,
                            *[f"{x:.10f}" for x in s],
                        ]
                    )
                f.flush()
        del encode
    print("Finished", round(time.monotonic() - started, 1), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cache", type=Path, required=True)
    p.add_argument("--model-cache", type=Path)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--threads", type=int, default=5)
    p.add_argument(
        "--reuse",
        action="store_true",
        help="Use recorded outputs for the three original languages",
    )
    p.add_argument("--offline", action="store_true")
    run(p.parse_args())
