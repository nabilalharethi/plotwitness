from __future__ import annotations

import csv
import json
import math
import unicodedata
from collections import defaultdict
from collections.abc import Callable, Iterable, Mapping
from dataclasses import asdict, dataclass
from pathlib import Path

from .stats import holm, summary


def _text(x, field, blank=False):
    if isinstance(x, bool) or not isinstance(x, (str, int)):
        raise ValueError(f"{field} must be a string or integer")
    value = unicodedata.normalize("NFC", str(x).strip())
    if not value and not blank:
        raise ValueError(f"Missing {field}")
    if "\x00" in value or len(value) > 32768:
        raise ValueError(f"Invalid {field}")
    return value


@dataclass(frozen=True)
class Case:
    id: str
    language: str
    text: str
    expected: str
    task: str = "Evaluation"
    block: str | None = None
    choices: tuple[str, ...] = ()


@dataclass(frozen=True)
class Input:
    """Only these fields are provided to the prediction function."""

    text: str
    language: str
    task: str
    choices: tuple[str, ...]


@dataclass(frozen=True)
class Row:
    id: str
    language: str
    expected: str
    prediction: str
    task: str = "Evaluation"
    block: str | None = None
    text: str = ""

    @property
    def key(self):
        return self.language, self.task, self.id


class Run:
    def __init__(self, rows: Iterable[Row], name="Run"):
        self.name = _text(name, "name")
        result = {}
        for i, r in enumerate(rows, 1):
            if i > 20000:
                raise ValueError("Maximum 20,000 rows per run")
            row = Row(
                _text(r.id, "id"),
                _text(r.language, "language"),
                _text(r.expected, "expected"),
                _text(r.prediction, "prediction", True),
                _text(r.task, "task"),
                _text(r.block if r.block is not None else r.id, "block"),
                _text(r.text, "text", True),
            )
            if row.key in result:
                raise ValueError(f"Duplicate language/task/id at row {i}")
            result[row.key] = row
        if not result:
            raise ValueError("Empty run")
        self.rows = tuple(result.values())

    @classmethod
    def read(cls, path, name="Run", *, blocks: Mapping[str, str] | None = None):
        required = {"id", "language", "expected", "prediction"}
        scores = [f"score{i}" for i in range(1, 5)]
        with Path(path).open("r", encoding="utf-8-sig", newline="") as stream:
            reader = csv.reader(stream, strict=True)
            head = next(reader, [])
            fields = set(head)
            allowed = required | {"task", "block"} | set(scores)
            if (
                not required <= fields
                or fields - allowed
                or len(head) != len(fields)
                or (fields.intersection(scores) and not set(scores) <= fields)
            ):
                raise ValueError(
                    "Expected id,language,expected,prediction and optional task, block, score1 to score4"
                )

            def parsed():
                for cells in reader:
                    if not cells:
                        continue
                    if len(cells) != len(head):
                        raise ValueError(
                            f"Invalid field count at line {reader.line_num}"
                        )
                    r = dict(zip(head, cells))
                    if scores[0] in fields:
                        values = [float(r.pop(k)) for k in scores]
                        pred = r["prediction"].strip()
                        if (
                            not all(map(math.isfinite, values))
                            or pred not in {"1", "2", "3", "4"}
                            or r["expected"].strip() not in {"1", "2", "3", "4"}
                            or values[int(pred) - 1] != max(values)
                        ):
                            raise ValueError(
                                f"Invalid option scores at line {reader.line_num}"
                            )
                    if blocks is not None:
                        key = _text(r["id"], "id")
                        if key not in blocks or (
                            "block" in r and r["block"] != blocks[key]
                        ):
                            raise ValueError(
                                f"Unmatched block at line {reader.line_num}"
                            )
                        r["block"] = _text(blocks[key], "block")
                    yield Row(**r)

            return cls(parsed(), name)

    def write(self, path, *, desktop=False):
        fields = ["id", "language", "task", "expected", "prediction"]
        if not desktop:
            fields.append("block")
        with Path(path).open("w", encoding="utf8", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(fields)
            for row in self.rows:
                w.writerow([getattr(row, k) for k in fields])


def evaluate(cases: Iterable[Case], predict: Callable[[Input], str | int], name="Run"):
    """Run a supplied callable on blinded inputs. An empty string is an abstention."""

    def rows():
        for case in cases:
            if isinstance(case.choices, str):
                raise ValueError("choices must be a sequence of options")
            item = Input(
                _text(case.text, "text"),
                _text(case.language, "language"),
                _text(case.task, "task"),
                tuple(_text(s, "choice") for s in case.choices),
            )
            yield Row(
                case.id,
                item.language,
                case.expected,
                predict(item),
                item.task,
                case.block,
                item.text
                + "".join(f"\n{i}. {s}" for i, s in enumerate(item.choices, 1)),
            )

    return Run(rows(), name)


@dataclass(frozen=True)
class Policy:
    max_losses: int | None = None
    max_drop_pp: float | None = None
    max_slice_drop_pp: float | None = None
    min_slice_size: int = 1

    def __post_init__(self):
        if self.max_losses is not None and (
            type(self.max_losses) is not int or self.max_losses < 0
        ):
            raise ValueError("max_losses must be a nonnegative integer")
        if type(self.min_slice_size) is not int or self.min_slice_size < 1:
            raise ValueError("min_slice_size must be a positive integer")
        for value in (self.max_drop_pp, self.max_slice_drop_pp):
            if value is not None and (
                type(value) not in (float, int) or not 0 <= value <= 100
            ):
                raise ValueError("Drop limits must be 0 to 100 percentage points")


@dataclass(frozen=True)
class Pair:
    id: str
    language: str
    task: str
    block: str
    expected: str
    a: str
    b: str
    text: str

    @property
    def a_pass(self):
        return self.a == self.expected

    @property
    def b_pass(self):
        return self.b == self.expected

    @property
    def outcome(self):
        return (
            ("both" if self.b_pass else "loss")
            if self.a_pass
            else ("gain" if self.b_pass else "neither")
        )


class Report:
    def __init__(self, pairs, labels, policy):
        self.pairs = tuple(pairs)
        self.overall = summary(self.pairs)
        self.names, self.policy = labels, policy
        buckets = defaultdict(list)
        for p in self.pairs:
            buckets[p.language, p.task].append(p)
        self.slices = [
            dict(language=l, task=t, **summary(v))
            for (l, t), v in sorted(buckets.items())
        ]
        for s, adj in zip(self.slices, holm([s["p"] for s in self.slices])):
            s["p_holm"] = adj
        self.failures = []
        if policy.max_losses is not None and self.overall["losses"] > policy.max_losses:
            self.failures.append(
                {"rule": "max_losses", "actual": self.overall["losses"]}
            )
        if (
            policy.max_drop_pp is not None
            and -self.overall["delta_pp"] > policy.max_drop_pp
        ):
            self.failures.append(
                {"rule": "max_drop_pp", "actual": -self.overall["delta_pp"]}
            )
        if policy.max_slice_drop_pp is not None:
            checked = [s for s in self.slices if s["n"] >= policy.min_slice_size]
            if not checked:
                raise ValueError("No slice meets min_slice_size")
            for s in checked:
                if -s["delta_pp"] > policy.max_slice_drop_pp:
                    self.failures.append(
                        dict(
                            rule="max_slice_drop_pp",
                            language=s["language"],
                            task=s["task"],
                            actual=-s["delta_pp"],
                        )
                    )

    @property
    def passed(self):
        return not self.failures

    def as_dict(self):
        return dict(
            schema="plotwitness/1.0",
            names=self.names,
            overall=self.overall,
            slices=self.slices,
            policy=asdict(self.policy),
            failures=self.failures,
            passed=self.passed,
            test="exact two-sided block sign permutation",
            adjustment="Holm across all language-task pairs",
        )

    def write_json(self, path):
        Path(path).write_text(
            json.dumps(self.as_dict(), ensure_ascii=False, indent=2, allow_nan=False)
            + "\n",
            encoding="utf8",
        )

    def write_html(self, path, *, include_text=False, notice=""):
        """Opt-in case-level export. Includes IDs, expected values and labels."""
        data = self.as_dict()
        data["notice"] = notice
        data["rows"] = [
            [
                r.id,
                r.language,
                r.task,
                r.expected,
                r.a,
                r.b,
                r.outcome,
                r.text if include_text else "",
            ]
            for r in self.pairs
        ]
        raw = json.dumps(
            data, ensure_ascii=False, separators=(",", ":"), allow_nan=False
        )
        template = Path(__file__).with_name("review.html").read_text(encoding="utf8")
        Path(path).write_text(
            template.replace("%%PAYLOAD%%", raw.replace("<", "\\u003c")),
            encoding="utf8",
        )


def compare(reference: Run, candidate: Run, *, policy: Policy | None = None):
    other = {r.key: r for r in candidate.rows}
    pairs = []
    for i, a in enumerate(reference.rows, 1):
        b = other.pop(a.key, None)
        if b is None:
            raise ValueError(f"Missing candidate at reference row {i}")
        if a.expected != b.expected or a.block != b.block:
            raise ValueError(f"Key or block changed at reference row {i}")
        if a.text and b.text and a.text != b.text:
            raise ValueError(f"Input changed at reference row {i}")
        pairs.append(
            Pair(
                a.id,
                a.language,
                a.task,
                a.block,
                a.expected,
                a.prediction,
                b.prediction,
                a.text or b.text,
            )
        )
    if other:
        raise ValueError(f"Candidate contains {len(other)} unmatched rows")
    return Report(pairs, (reference.name, candidate.name), policy or Policy())


def compare_files(
    reference, candidate, *, names=("Reference", "Candidate"), policy=None, blocks=None
):
    return compare(
        Run.read(reference, names[0], blocks=blocks),
        Run.read(candidate, names[1], blocks=blocks),
        policy=policy,
    )
