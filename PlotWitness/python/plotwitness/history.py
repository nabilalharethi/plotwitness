"""Append-only series of aligned model runs. All files remain local."""

import hashlib
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from .core import Run, Row, compare, _text

DDL = """
CREATE TABLE IF NOT EXISTS pw_series (
    series TEXT PRIMARY KEY, digest TEXT NOT NULL, size INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS pw_run (
    id INTEGER PRIMARY KEY, series TEXT NOT NULL REFERENCES pw_series(series),
    name TEXT NOT NULL, created TEXT NOT NULL, source TEXT NOT NULL,
    UNIQUE (series, name));
CREATE TABLE IF NOT EXISTS pw_case (
    run_id INTEGER NOT NULL REFERENCES pw_run(id), pos INTEGER NOT NULL,
    item TEXT NOT NULL, language TEXT NOT NULL, task TEXT NOT NULL, block TEXT NOT NULL,
    expected TEXT NOT NULL, prediction TEXT NOT NULL,
    PRIMARY KEY (run_id, pos), UNIQUE (run_id, language, task, item));
"""


def _name(value):
    name = _text(value, "name")
    if len(name) > 120 or any(ord(c) < 32 for c in name):
        raise ValueError("Use a single-line name of at most 120 characters")
    return name


def _fingerprint(rows):
    # The canonical order also controls the columns in every exported snapshot.
    h = hashlib.sha256()
    for r in rows:
        h.update(
            json.dumps(
                [*r.key, r.block, r.expected, r.text], separators=(",", ":")
            ).encode()
        )
        h.update(b"\n")
    return h.hexdigest()


class History:
    """One file per workspace. Use one series per fixed evaluation set."""

    def __init__(self, path):
        self.path = Path(path).expanduser().resolve()
        with self._open() as db:
            db.executescript(DDL)

    @contextmanager
    def _open(self):
        db = sqlite3.connect(self.path, timeout=10)
        try:
            db.execute("PRAGMA foreign_keys=ON")
            with db:
                yield db
        finally:
            db.close()

    def record(self, series, run, *, source="local"):
        return self.record_many(series, [run], source=source)[0]

    def record_many(self, series, runs, *, source="local"):
        """Commit a batch atomically. Duplicate names and dataset drift roll back."""
        series = _name(series)
        source = _name(source)
        ids = []
        with self._open() as db:
            db.execute("BEGIN IMMEDIATE")
            for run in runs:
                rows = sorted(run.rows, key=lambda r: r.key)
                stamp = _fingerprint(rows)
                db.execute(
                    "INSERT OR IGNORE INTO pw_series VALUES(?,?,?)",
                    (series, stamp, len(rows)),
                )
                expected = db.execute(
                    "SELECT digest FROM pw_series WHERE series=?", (series,)
                ).fetchone()[0]
                if stamp != expected:
                    raise ValueError(
                        "The item set, keys, blocks or input text changed. Use a new series."
                    )
                name = _name(run.name)
                try:
                    inserted = db.execute(
                        "INSERT INTO pw_run(series,name,created,source) VALUES(?,?,?,?)",
                        (
                            series,
                            name,
                            datetime.now(timezone.utc).isoformat(timespec="seconds"),
                            source,
                        ),
                    )
                except sqlite3.IntegrityError as e:
                    raise ValueError(
                        f"Run name already exists in this series: {name}"
                    ) from e
                ids.append(inserted.lastrowid)
                db.executemany(
                    "INSERT INTO pw_case VALUES(?,?,?,?,?,?,?,?)",
                    (
                        (
                            ids[-1],
                            i,
                            r.id,
                            r.language,
                            r.task,
                            r.block,
                            r.expected,
                            r.prediction,
                        )
                        for i, r in enumerate(rows)
                    ),
                )
            if not ids:
                raise ValueError("Supply at least one run")
        return ids

    def runs(self, series):
        with self._open() as db:
            rows = db.execute(
                """SELECT r.name,r.created,r.source,count(*),sum(c.prediction=c.expected)
                               FROM pw_run r JOIN pw_case c ON r.id=c.run_id
                               WHERE r.series=? GROUP BY r.id ORDER BY r.id""",
                (_name(series),),
            )
            return [
                dict(name=n, created=d, source=s, total=t, correct=k)
                for n, d, s, t, k in rows
            ]

    def get(self, series, name):
        with self._open() as db:
            rows = db.execute(
                """SELECT c.item,c.language,c.expected,c.prediction,c.task,c.block
                               FROM pw_case c JOIN pw_run r ON c.run_id=r.id
                               WHERE r.series=? AND r.name=? ORDER BY c.pos""",
                (_name(series), _name(name)),
            ).fetchall()
        if not rows:
            raise ValueError("Unknown series or run")
        return Run((Row(*r) for r in rows), name)

    def compare(self, series, base, candidate, *, policy=None):
        if _name(base) == _name(candidate):
            raise ValueError("Choose two different versions")
        return compare(
            self.get(series, base), self.get(series, candidate), policy=policy
        )

    def snapshot(self, series, *, names=None):
        """Export a compact version matrix. Caller controls which versions leave the DB."""
        info = {x["name"]: x for x in self.runs(series)}
        selected = list(info) if names is None else list(names)
        if not 2 <= len(selected) <= 32 or len(set(selected)) != len(selected):
            raise ValueError("Select 2–32 distinct runs")
        if not set(selected) <= info.keys():
            raise ValueError("Unknown run")
        runs = [self.get(series, n) for n in selected]
        rows = []
        for aligned in zip(*(run.rows for run in runs), strict=True):
            first = aligned[0]
            if any(
                (r.key, r.expected, r.block) != (first.key, first.expected, first.block)
                for r in aligned
            ):
                raise ValueError("Mismatched stored rows")
            rows.append(
                [
                    first.id,
                    first.language,
                    first.task,
                    first.expected,
                    *[r.prediction for r in aligned],
                ]
            )
        return {
            "format": "plotwitness/history-1",
            "series": _name(series),
            "versions": [info[n] for n in selected],
            "rows": rows,
        }

    def export(self, series, path, *, names=None):
        path = Path(path)
        if path.resolve() == self.path or path.exists():
            raise ValueError("Choose a new report path")
        if path.suffix not in (".html", ".json"):
            raise ValueError("Use an .html or .json file")
        out = render(self.snapshot(series, names=names), html=path.suffix == ".html")
        with path.open("x", encoding="utf8", newline="\n") as f:
            f.write(out)


def render(payload, *, html=True):
    data = json.dumps(
        payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")
    ).replace("<", "\\u003c")
    if len(data.encode("utf8")) > 25_000_000:
        raise ValueError("Snapshot exceeds 25 MB. Select fewer runs.")
    if not html:
        return data
    template = Path(__file__).with_name("history.html").read_text(encoding="utf8")
    return template.replace("%%HISTORY%%", data)


def demonstration():
    """Three small, synthetic support classifiers. One apparently fixed error returns."""
    examples = [
        ("Delivery", "Delivery", "Access", "Delivery"),
        ("Billing", "Access", "Billing", "Billing"),
        ("Access", "Access", "Access", "Access"),
        ("Delivery", "Delivery", "Access", "Access"),
        ("Billing", "Delivery", "Billing", "Billing"),
        ("Access", "Access", "Access", "Access"),
        ("Delivery", "Delivery", "Access", "Delivery"),
        ("Billing", "Billing", "Billing", "Billing"),
    ]
    runs = [[], [], []]
    for i, labels in enumerate(examples, 1):
        for lang in ("English", "Swedish", "Arabic"):
            key = labels[0]
            pred = (
                labels[1:]
                if lang == "Swedish"
                else (
                    ("Access", key, "Access" if i == 2 and lang == "English" else key)
                    if i in (1, 2, 5, 7)
                    else (key, key, key)
                )
            )
            for j, value in enumerate(pred):
                runs[j].append(Row(f"T{i:02}", lang, key, value, "Routing"))
    return [
        Run(rows, name) for rows, name in zip(runs, ["Original", "Update", "Patch"])
    ]
