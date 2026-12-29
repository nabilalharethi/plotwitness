"""Measure choice stability for four cyclic layouts, keeping answer identities fixed."""

import argparse
import csv
import hashlib
import json
import time
from pathlib import Path

from qa_run import (
    LABELS,
    ROOT,
    MT5Config,
    MT5ForConditionalGeneration,
    Tokenizer,
    load_file,
    prompt,
    torch,
    verified_model,
)


def select_ids(english, gold, wave="pilot", evidence=None):
    # Deterministic stratified sample, independent of all model scores.
    ordered = sorted(
        range(900),
        key=lambda i: hashlib.sha256(
            f"PlotWitness-order-20261228-B{i + 1:03}".encode()
        ).digest(),
    )
    chosen = []
    used = set()
    counts = [0] * 4
    if wave == "replication":
        # Lock the pilot and choose disjoint passages before looking at any scores.
        used.update(english["questions"][i][0] for i in select_ids(english, gold))
    for i in ordered:
        if wave == "replication" and any(
            len({x.strip() for x in d["questions"][i][4:]}) != 4
            for d in evidence.values()
        ):
            continue
        source = english["questions"][i][0]
        answer = gold[i] - 1
        if source in used or counts[answer] >= 8:
            continue
        counts[answer] += 1
        used.add(source)
        chosen.append(i)
    if counts != [8] * 4:
        raise ValueError("Stratification failed")
    return sorted(chosen)


def run(args):
    folder = verified_model(args.model, args.cache / args.model, args.download)
    start = time.monotonic()
    evidence = json.loads(
        (ROOT / "examples/world/questions.json").read_text(encoding="utf8")
    )
    with (ROOT / "examples/belebele/mini.csv").open(encoding="utf8") as f:
        gold = [
            int(r["expected"]) for r in csv.DictReader(f) if r["language"] == "English"
        ]
    subset = select_ids(evidence["English"], gold, args.wave, evidence)
    print("Sample IDs", [i + 1 for i in subset], flush=True)
    torch.set_num_threads(args.threads)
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
    args.out.mkdir(exist_ok=True, parents=True)
    with (
        (args.out / (args.model + ".csv")).open("x", encoding="utf8", newline="") as f,
        torch.inference_mode(),
    ):
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            [
                "id",
                "language",
                "rotation",
                "expected",
                "slot",
                "answer",
                "scoreA",
                "scoreB",
                "scoreC",
                "scoreD",
            ]
        )
        for lang, d in evidence.items():
            texts = []
            for i in subset:
                item = d["questions"][i]
                for r in range(4):
                    form = item[:4] + item[4 + r :] + item[4 : 4 + r]
                    texts.append(prompt(form, d["passages"][item[2]]))
            seqs = [e.ids for e in t.encode_batch(texts)]
            order = sorted(range(len(seqs)), key=lambda i: len(seqs[i]))
            assert len(seqs) == 128 and max(map(len, seqs)) < 1024
            print(
                args.model,
                lang,
                round(time.monotonic() - start, 1),
                "sec",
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
            for offset, logits in enumerate(out):
                index, r = divmod(offset, 4)
                i = subset[index]
                slot = logits.index(max(logits))
                writer.writerow(
                    [
                        f"B{i + 1:03}",
                        lang,
                        r,
                        gold[i],
                        slot + 1,
                        (slot + r) % 4 + 1,
                        *[f"{x:.10f}" for x in logits],
                    ]
                )
            f.flush()
    print(args.model, "finished", round(time.monotonic() - start, 1), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--threads", type=int, default=4)
    parser.add_argument("--model", choices=["mt0-small", "mt0-base"], required=True)
    parser.add_argument(
        "--wave", choices=["pilot", "replication"], default="replication"
    )
    parser.add_argument("--download", action="store_true")
    run(parser.parse_args())
