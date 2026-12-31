"""PlotWitness Data. Stream paired CSVs to SQLite and export aggregate-only Atlas reports."""
import argparse
import csv
import json
from pathlib import Path
import sqlite3
import sys
from contextlib import closing

VERSION = "plotwitness-pairs-1"
HEADER = ["case", "question", "before", "after"]
MAX_GROUPS = 10000
BATCH = 4096


def text(value, field):
    value = value.strip()
    if not value or len(value) > 120 or not value.isprintable():
        raise ValueError(f"{field} must have 1–120 printable characters")
    return value


def connect(path):
    conn = sqlite3.connect(path)
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA temp_store=FILE")
    conn.execute("PRAGMA cache_size=-16384")
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS pw_runs(
            id INTEGER PRIMARY KEY, label TEXT UNIQUE NOT NULL,
            imported TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS pw_pairs(
            run INTEGER NOT NULL REFERENCES pw_runs(id),
            item TEXT NOT NULL, question TEXT NOT NULL, segment TEXT NOT NULL,
            a INTEGER NOT NULL CHECK(a IN (0,1)), b INTEGER NOT NULL CHECK(b IN (0,1)),
            PRIMARY KEY(run,item)
        ) WITHOUT ROWID;
        CREATE INDEX IF NOT EXISTS pw_segments ON pw_pairs(run,segment,a,b);
        CREATE INDEX IF NOT EXISTS pw_questions ON pw_pairs(run,question);
    """)
    return conn


def load(db, path, label):
    label = text(label, "Run name")
    with path.open(encoding="utf-8-sig", newline="") as stream, db:
        reader = csv.reader(stream, strict=True)
        header = next(reader, None)
        if header not in (HEADER, HEADER + ["segment"]):
            raise ValueError("Expected case,question,before,after with optional final segment")
        try:
            run = db.execute("INSERT INTO pw_runs(label) VALUES(?)", (label,)).lastrowid
        except sqlite3.IntegrityError as exc:
            raise ValueError("That run already exists. Use a new name.") from exc
        total = 0
        batch = []
        segments = set()

        def flush():
            try:
                db.executemany("INSERT INTO pw_pairs VALUES(?,?,?,?,?,?)", batch)
            except sqlite3.IntegrityError as exc:
                raise ValueError(f"Duplicate case or invalid pair in records {total-len(batch)+1}–{total}") from exc
            batch.clear()

        for row in reader:
            if len(row) != len(header) or any(x.strip() not in ("0", "1") for x in row[2:4]):
                raise ValueError(f"Line {reader.line_num} needs two binary scores and all fields")
            group = text(row[4], "Segment") if len(header) == 5 else "All cases"
            segments.add(group)
            if len(segments) > MAX_GROUPS:
                raise ValueError("Use at most 10,000 segments. Group rare labels before importing.")
            batch.append((run, text(row[0], "Case"), text(row[1], "Question"),
                          group, int(row[2]), int(row[3])))
            total += 1
            if len(batch) == BATCH:
                flush()
        if not total:
            raise ValueError("No paired cases found")
        flush()
    return total


def report(db, name):
    entry = db.execute("SELECT id, label FROM pw_runs WHERE label=?", (text(name, "Run name"),)).fetchone()
    if not entry:
        raise ValueError("Unknown run. Use the list command to check names.")
    run, label = entry
    rows = db.execute("""
        SELECT segment, sum(a=1 AND b=1), sum(a=0 AND b=1),
               sum(a=1 AND b=0), sum(a=0 AND b=0)
        FROM pw_pairs WHERE run=? GROUP BY segment ORDER BY segment
    """, (run,))
    groups = [dict(zip(("label", "both", "gain", "loss", "neither"), row)) for row in rows]
    questions = db.execute("SELECT count(DISTINCT question) FROM pw_pairs WHERE run=?", (run,)).fetchone()[0]
    return {"schema": VERSION, "name": label, "questions": questions, "groups": groups}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=Path("pairs.sqlite3"))
    commands = parser.add_subparsers(dest="action", required=True)
    source = commands.add_parser("load", help="Import a CSV under a new name")
    source.add_argument("csv", type=Path)
    source.add_argument("name")
    commands.add_parser("list", help="Show previously imported runs")
    export = commands.add_parser("report", help="Create a new JSON file for the Atlas Database tab")
    export.add_argument("name")
    export.add_argument("out", type=Path)
    args = parser.parse_args()
    try:
        if args.action != "load" and not args.db.is_file():
            raise ValueError("Database not found. Load a CSV first.")
        with closing(connect(args.db)) as db:
            if args.action == "load":
                n = load(db, args.csv, args.name)
                print(f"Imported {n:,} cases into {args.db}")
            elif args.action == "list":
                for label, date, n in db.execute("""
                        SELECT label, imported, count(*) FROM pw_runs JOIN pw_pairs ON id=run
                        GROUP BY id ORDER BY id"""):
                    print(f"{label}\t{date} UTC\t{n:,} cases")
            else:
                result = report(db, args.name)
                with args.out.open("x", encoding="utf-8") as out:
                    json.dump(result, out, ensure_ascii=False)
                print(f"Open {args.out} in Answer Atlas → Database. Check group labels and small counts before sharing.")
    except (OSError, sqlite3.Error, csv.Error, ValueError) as exc:
        print(f"PlotWitness Data: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
