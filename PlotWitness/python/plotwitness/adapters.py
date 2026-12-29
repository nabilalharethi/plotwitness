"""Optional local multiple-choice model adapters. Inputs never carry the answer key."""

import http.client
import json
from pathlib import Path
from .core import Input


def prompt(item: Input) -> str:
    if len(item.choices) != 4:
        raise ValueError("Four options required in the original order")
    context, sep, question = item.text.rpartition("\n\n")
    start = ("Passage: " + context.strip() + "\n") if sep else ""
    return (
        "Read the passage and answer the question. Choose A, B, C or D.\n"
        + start
        + "Question: "
        + question.strip()
        + "\n"
        + "\n".join(
            f"{letter}. {text.strip()}" for letter, text in zip("ABCD", item.choices)
        )
        + "\nAnswer:"
    )


class HuggingFace:
    """CPU inference with a local safetensors checkpoint and fast tokenizer."""

    def __init__(self, path, *, max_tokens=1024, threads=None):
        path = Path(path).expanduser().resolve(strict=True)
        if not path.is_dir() or not (path / "tokenizer.json").is_file():
            raise ValueError("Choose a local Transformers folder with tokenizer.json")
        try:
            import torch
            from tokenizers import Tokenizer
            from transformers import (
                AutoConfig,
                AutoModelForSeq2SeqLM,
                AutoModelForCausalLM,
            )
        except ImportError as e:
            raise RuntimeError(
                "The local HF adapter needs torch, tokenizers and transformers"
            ) from e
        if threads is not None:
            torch.set_num_threads(threads)
        self.torch = torch
        self.max_tokens = max_tokens
        cfg = AutoConfig.from_pretrained(
            str(path), local_files_only=True, trust_remote_code=False
        )
        self.encdec = bool(cfg.is_encoder_decoder)
        cls = AutoModelForSeq2SeqLM if self.encdec else AutoModelForCausalLM
        self.model = cls.from_pretrained(
            str(path),
            local_files_only=True,
            trust_remote_code=False,
            use_safetensors=True,
            config=cfg,
        ).eval()
        self.tokenizer = Tokenizer.from_file(str(path / "tokenizer.json"))
        self.tokenizer.no_padding()
        self.tokenizer.no_truncation()
        self.tokens = [
            self.tokenizer.encode(x, add_special_tokens=False).ids for x in "ABCD"
        ]
        if (
            any(len(x) != 1 for x in self.tokens)
            or len({x[0] for x in self.tokens}) != 4
        ):
            raise ValueError(
                "Tokenizer must represent A through D as distinct single labels"
            )
        if self.encdec and cfg.decoder_start_token_id is None:
            raise ValueError("A decoder start token is required")

    def __call__(self, item):
        ids = self.tokenizer.encode(prompt(item)).ids
        if len(ids) > self.max_tokens:
            raise ValueError("Prompt exceeds max_tokens. No truncation was applied.")
        t = self.torch
        with t.inference_mode():
            x = t.tensor([ids], dtype=t.long)
            opts = {}
            if self.encdec:
                opts["decoder_input_ids"] = t.tensor(
                    [[self.model.config.decoder_start_token_id]]
                )
            y = self.model(
                input_ids=x, attention_mask=t.ones_like(x), use_cache=False, **opts
            )
            logits = y.logits[0, -1, [q[0] for q in self.tokens]]
            if not t.isfinite(logits).all():
                raise ValueError("Non-finite model score")
            return int(logits.argmax()) + 1


class Ollama:
    """Constrained JSON answer from a locally installed Ollama model."""

    def __init__(self, model, *, port=11434, timeout=120):
        if (
            not isinstance(model, str)
            or not model.strip()
            or "cloud" in model.lower()
            or "://" in model
        ):
            raise ValueError("Specify a local model name")
        if type(port) is not int or not 1 <= port <= 65535:
            raise ValueError("Invalid local port")
        self.model = model.strip()
        self.port = port
        self.timeout = timeout
        info = self._post("/api/show", {"model": self.model})
        if (
            info.get("remote_host")
            or info.get("remote_model")
            or not info.get("details")
        ):
            raise ValueError(
                "Local model metadata required. Remote models are disabled."
            )

    def _post(self, path, data):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=self.timeout)
        try:
            conn.request(
                "POST",
                path,
                body=json.dumps(data).encode(),
                headers={"Content-Type": "application/json"},
            )
            res = conn.getresponse()
            if res.status != 200:
                raise ValueError(
                    f"Ollama returned HTTP {res.status}. Check the locally installed model."
                )
            raw = res.read(4194305)
            if len(raw) > 4194304:
                raise ValueError("Unexpected Ollama response size")
            payload = json.loads(raw)
            if not isinstance(payload, dict) or payload.get("error"):
                raise ValueError("Invalid Ollama response")
            return payload
        finally:
            conn.close()

    def __call__(self, item):
        schema = {
            "type": "object",
            "properties": {"answer": {"type": "string", "enum": list("ABCD")}},
            "additionalProperties": False,
            "required": ["answer"],
        }
        obj = self._post(
            "/api/generate",
            {
                "model": self.model,
                "prompt": prompt(item)
                + '\nReply only as JSON with the key "answer" and a letter A, B, C or D.',
                "stream": False,
                "format": schema,
                "options": {
                    "temperature": 0,
                    "seed": 31,
                    "num_predict": 48,
                    "num_ctx": 4096,
                },
            },
        )
        if (
            obj.get("done") is not True
            or obj.get("done_reason") == "length"
            or not isinstance(obj.get("response"), str)
        ):
            raise ValueError("No complete model answer")
        result = json.loads(obj["response"])
        if (
            not isinstance(result, dict)
            or set(result) != {"answer"}
            or result.get("answer") not in list("ABCD")
        ):
            raise ValueError("Unexpected response. A single answer letter is required.")
        return "ABCD".index(result["answer"]) + 1
