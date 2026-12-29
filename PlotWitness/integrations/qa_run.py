"""Reproduce the cross-lingual multiple-choice run on the bundled test data."""

import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import time
import shutil
import tempfile
import urllib.request

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
os.environ["TOKENIZERS_PARALLELISM"] = "false"
import torch
from tokenizers import Tokenizer
from safetensors.torch import load_file
from transformers import MT5Config, MT5ForConditionalGeneration

ROOT = Path(__file__).resolve().parents[1]
LABELS = "ABCD"


def verified_model(name, folder, download=False):
    manifest = json.loads(Path(__file__).with_name("qa_models.json").read_text())[name]
    folder.mkdir(exist_ok=True, parents=True)

    def verify(path, expected):
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                raise ValueError(f"Unexpected file digest for {path.name}")

    for filename, digest in manifest["files"].items():
        target = folder / filename
        if target.is_file():
            verify(target, digest)
            continue
        if not download:
            raise FileNotFoundError(
                f"Missing {target}. Supply the file or specify --download."
            )
        url = f"https://huggingface.co/{manifest['repository']}/resolve/{manifest['revision']}/{filename}"
        with tempfile.TemporaryDirectory(dir=folder) as temp:
            path = Path(temp) / filename
            with (
                urllib.request.urlopen(url, timeout=600) as response,
                path.open("wb") as f,
            ):
                shutil.copyfileobj(response, f)
            verify(path, digest)
            path.replace(target)
    return folder


def prompt(item, passage):
    return (
        "Read the passage and answer the question. Choose A, B, C or D.\n"
        + "Passage: "
        + passage.strip()
        + "\nQuestion: "
        + item[3].strip()
        + "\n"
        + "\n".join(
            f"{letter}. {text.strip()}" for letter, text in zip(LABELS, item[4:])
        )
        + "\nAnswer:"
    )


def run(name, folder, target, threads, world=False):
    torch.set_num_threads(threads)
    start = time.monotonic()
    t = Tokenizer.from_file(str(folder / "tokenizer.json"))
    t.no_padding()
    t.no_truncation()
    tokens = [t.encode(c, add_special_tokens=False).ids for c in LABELS]
    assert tokens == [[298], [364], [371], [431]]
    cfg = MT5Config.from_json_file(str(folder / "config.json"))
    with torch.device("meta"):
        model = MT5ForConditionalGeneration(cfg)
    weights = load_file(str(folder / "model.safetensors"), device="cpu")
    for prefix in ("encoder", "decoder"):
        weights[prefix + ".embed_tokens.weight"] = weights["shared.weight"]
    model.load_state_dict(weights, strict=True, assign=True)
    model.eval()
    dataset = ROOT / "examples" / ("world" if world else "belebele")
    evidence = json.loads((dataset / "questions.json").read_text(encoding="utf8"))
    with (dataset / "mini.csv").open(encoding="utf8") as f:
        keys = {(r["id"], r["language"]): r["expected"] for r in csv.DictReader(f)}
    target.mkdir(exist_ok=True, parents=True)
    # The answer key is used only for writing the output after computing the logits.
    with (
        (target / (name + ".csv")).open("x", encoding="utf8", newline="") as f,
        torch.inference_mode(),
    ):
        writer = csv.writer(f, lineterminator="\n")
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
        for lang, d in evidence.items():
            texts = [prompt(q, d["passages"][q[2]]) for q in d["questions"]]
            seqs = [e.ids for e in t.encode_batch(texts)]
            order = sorted(range(len(seqs)), key=lambda i: len(seqs[i]))
            assert len(seqs) == 900 and max(map(len, seqs)) < 1024
            print(
                name,
                lang,
                "tokens",
                sum(map(len, seqs)),
                "max",
                len(seqs[order[-1]]),
                "unknown",
                sum(s.count(2) for s in seqs),
                flush=True,
            )
            out = [None] * len(seqs)
            for s in range(0, len(order), 8):
                idx = order[s : s + 8]
                ids = torch.nn.utils.rnn.pad_sequence(
                    [torch.tensor(seqs[i]) for i in idx],
                    batch_first=True,
                    padding_value=cfg.pad_token_id,
                )
                mask = (ids != cfg.pad_token_id).long()
                start_ids = torch.full(
                    (len(idx), 1), cfg.decoder_start_token_id, dtype=torch.long
                )
                preds = model(
                    input_ids=ids,
                    attention_mask=mask,
                    decoder_input_ids=start_ids,
                    use_cache=False,
                ).logits[:, 0, [x[0] for x in tokens]]
                assert torch.isfinite(preds).all()
                for j, k in enumerate(idx):
                    out[k] = preds[j].tolist()
                if s % 200 == 0:
                    print(s, round(time.monotonic() - start, 1), "sec", flush=True)
            for i, logits in enumerate(out):
                k = f"B{i + 1:03}"
                writer.writerow(
                    [
                        k,
                        lang,
                        keys[k, lang],
                        logits.index(max(logits)) + 1,
                        *[f"{x:.10f}" for x in logits],
                    ]
                )
            f.flush()
    print(name, "finished", round(time.monotonic() - start, 1), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--threads", type=int, default=5)
    parser.add_argument("--model", choices=["mt0-small", "mt0-base"], required=True)
    parser.add_argument(
        "--download",
        action="store_true",
        help="Fetch missing pinned files from Hugging Face",
    )
    parser.add_argument(
        "--world", action="store_true", help="Run every question in all 16 languages"
    )
    args = parser.parse_args()
    if args.threads < 1:
        parser.error("Use at least one thread")
    if (args.out / (args.model + ".csv")).exists():
        parser.error("Choose an empty output path")
    verified_model(args.model, args.cache / args.model, args.download)
    run(args.model, args.cache / args.model, args.out, args.threads, args.world)
