"""Reproduce the two fixed multilingual retrieval baselines. No training or tuning."""

import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import shutil
import urllib.request

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
import numpy as np
import torch
from transformers import BertModel, BertConfig
from safetensors.torch import load_file
from tokenizers import Tokenizer

DATA_REF = "c8e56b6fb6e58e7000e648ffb8828375ac7c059b"
LANGS = {
    "eng_Latn": (
        "English",
        "15af884c2b5994fdc71199e79d553a1864b08ce1b31894aa87f6be925a064a31",
    ),
    "swe_Latn": (
        "Swedish",
        "c3e5e3f0e7d8ea6506c533c5812f39e5f0cd1a908ff9297a247e7977ac89eb6c",
    ),
    "arb_Arab": (
        "Arabic",
        "a2282b0974826172b1ce76a5d9e362091cfc8a7a25023df2d011f88f588b56e0",
    ),
}
MODELS = {
    "mini": [
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2",
        "e8f8c211226b894fcb81acc59f3b34ba3efd5f42",
        {
            "tokenizer.json": "2c3387be76557bd40970cec13153b3bbf80407865484b209e655e5e4729076b8",
            "config.json": "6300193cb75e01cf80c96decef7187dfb33094d97cc1490b7ead6ff134476e4e",
            "model.safetensors": "eaa086f0ffee582aeb45b36e34cdd1fe2d6de2bef61f8a559a1bbc9bd955917b",
        },
    ],
    "e5": [
        "intfloat/multilingual-e5-small",
        "614241f622f53c4eeff9890bdc4f31cfecc418b3",
        {
            "tokenizer.json": "0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39",
            "config.json": "69137736cab8b8903a07fe8afaafdda25aac55415a12a55d1bffa9f581abf959",
            "model.safetensors": "1a55775f53449dac10a2bcbc312469fac40b96d53198c407081a831f81c98477",
        },
    ],
}


def artifact(path, url, expected, offline):
    """Reuse only byte-verified input files."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        if offline:
            raise FileNotFoundError(path)
        tmp = path.with_suffix(".part")
        for ref in [url, url.replace(url.split("/resolve/")[1].split("/")[0], "main")]:
            try:
                with (
                    urllib.request.urlopen(ref, timeout=240) as r,
                    tmp.open("wb") as out,
                ):
                    shutil.copyfileobj(r, out)
                break
            except OSError:
                if "/resolve/main/" in ref:
                    raise
        if hashlib.sha256(tmp.read_bytes()).hexdigest() != expected:
            raise ValueError(
                f"Unexpected bytes in {tmp}. Check dataset and model revisions."
            )
        tmp.replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Cached file differs from pinned input: {path}")
    return path


def key(row):
    return row["link"], row.get("split", ""), int(row["question_number"])


def load(cache, offline):
    aligned = {}
    for code, (lang, digest) in LANGS.items():
        fname = code + ".jsonl"
        path = artifact(
            cache / fname,
            f"https://huggingface.co/datasets/facebook/belebele/resolve/{DATA_REF}/data/{fname}",
            digest,
            offline,
        )
        rows = [
            json.loads(line) for line in path.read_text(encoding="utf8").splitlines()
        ]
        by_id = {key(r): r for r in rows}
        if (
            len(rows) != 900
            or len(by_id) != 900
            or any(r["dialect"] != code for r in rows)
        ):
            raise ValueError(f"Invalid rows for {lang}")
        gold = {k: r["correct_answer_num"] for k, r in by_id.items()}
        if aligned and gold != expected:
            raise ValueError("Mismatch in question identities or answer keys")
        expected = gold
        aligned[lang] = [by_id[k] for k in sorted(by_id)]
    return aligned


def encoder(cache, model, threads, offline):
    name, rev, files = MODELS[model]
    base = f"https://huggingface.co/{name}/resolve/{rev}/"
    paths = {
        k: artifact(cache / model / k, base + k, h, offline) for k, h in files.items()
    }
    tokenizer = Tokenizer.from_file(str(paths["tokenizer.json"]))
    tokenizer.no_padding()
    tokenizer.no_truncation()
    torch.set_num_threads(threads)
    config = BertConfig.from_json_file(str(paths["config.json"]))
    net = BertModel(config)
    state = load_file(str(paths["model.safetensors"]), device="cpu")
    state.pop("embeddings.position_ids", None)
    net.load_state_dict(state, strict=True)
    del state
    net.eval()

    @torch.inference_mode()
    def encode(strings):
        # Length-sorted batches of 24. Preserve special tokens when a text exceeds 512.
        batch = tokenizer.encode_batch(strings)
        order = sorted(range(len(batch)), key=lambda i: len(batch[i].ids))
        out = np.empty((len(strings), 384), dtype=np.float64)
        print(
            f"{len(batch)} unique texts, {sum(len(x.ids) > 512 for x in batch)} truncated",
            flush=True,
        )
        for start in range(0, len(batch), 24):
            group = order[start : start + 24]
            width = min(512, len(batch[group[-1]].ids))
            ids = np.full(
                (len(group), width), tokenizer.token_to_id("<pad>"), dtype=np.int64
            )
            mask = np.zeros_like(ids)
            for i, j in enumerate(group):
                seq = batch[j].ids
                if len(seq) > 512:
                    seq = seq[:511] + seq[-1:]
                ids[i, : len(seq)] = seq
                mask[i, : len(seq)] = 1
            hidden = net(
                input_ids=torch.from_numpy(ids), attention_mask=torch.from_numpy(mask)
            ).last_hidden_state.numpy()
            pooled = (hidden * mask[..., None]).sum(axis=1) / mask.sum(axis=1)[:, None]
            out[group] = pooled / np.linalg.norm(pooled, axis=1, keepdims=True)
        return out

    return encode


def rank(items, model, encode):
    # No answer key enters the embedding or scoring functions.
    queries = [
        ("query: " if model == "e5" else "")
        + r["question"].strip()
        + " "
        + r[f"mc_answer{i}"].strip()
        for r in items
        for i in range(1, 5)
    ]
    docs = [
        ("passage: " if model == "e5" else "") + r["flores_passage"].strip()
        for r in items
    ]
    texts = list(dict.fromkeys(docs + queries))
    index = {t: i for i, t in enumerate(texts)}
    vec = encode(texts)
    q = vec[[index[t] for t in queries]].reshape(len(items), 4, -1)
    p = vec[[index[t] for t in docs]]
    scores = (q * p[:, None, :]).sum(axis=2)
    if not np.isfinite(scores).all():
        raise ValueError("Invalid cosine scores")
    return scores


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cache", type=Path, default=Path.home() / ".cache" / "plotwitness"
    )
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--threads", type=int, default=4)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    data = load(args.cache, args.offline)
    for model in MODELS:
        encode = encoder(args.cache, model, args.threads, args.offline)
        with (args.out / (model + ".csv")).open("w", encoding="utf8", newline="") as f:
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
            for lang, items in data.items():
                print(model, lang, flush=True)
                scores = rank(items, model, encode)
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
    evidence = {}
    for lang, items in data.items():
        links = list(dict.fromkeys(r["link"] for r in items))
        evidence[lang] = {
            "links": links,
            "passages": list(dict.fromkeys(r["flores_passage"] for r in items)),
        }
        evidence[lang]["questions"] = [
            [
                links.index(r["link"]),
                r["question_number"],
                evidence[lang]["passages"].index(r["flores_passage"]),
                r["question"],
                *[r[f"mc_answer{i}"] for i in range(1, 5)],
            ]
            for r in items
        ]
    (args.out / "questions.json").write_text(
        json.dumps(evidence, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf8",
    )


if __name__ == "__main__":
    main()
