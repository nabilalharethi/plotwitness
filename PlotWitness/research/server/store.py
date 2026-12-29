"""Transactional storage for validated study sessions. One connection per operation."""

import json
import sqlite3
from contextlib import closing, contextmanager

from cohort import report, reviewer, validate


class Duplicate(Exception):
    pass


class Store:
    def __init__(self, database):
        self.database = database
        self.postgres = database.startswith(("postgresql://", "postgres://"))
        if "://" in database and not self.postgres:
            raise ValueError("Use a SQLite file or PostgreSQL URL")
        self.param = "%s" if self.postgres else "?"
        with self.connect() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS pw_sessions_v1 (
                session_id TEXT PRIMARY KEY, protocol TEXT NOT NULL, payload TEXT NOT NULL)""")

    @contextmanager
    def connect(self):
        if self.postgres:
            import psycopg

            conn = psycopg.connect(self.database, connect_timeout=5)
        else:
            conn = sqlite3.connect(self.database, timeout=5)
        with closing(conn), conn:
            yield conn

    def add(self, records):
        for r in records:
            validate(r)
        # Sort keys for consistent lock order across overlapping batches.
        with self.connect() as db:
            values = ",".join([self.param] * 3)
            for record in sorted(records, key=lambda r: r["session_id"]):
                result = db.execute(
                    f"INSERT INTO pw_sessions_v1 (session_id,protocol,payload) VALUES ({values}) "
                    "ON CONFLICT(session_id) DO NOTHING",
                    (record["session_id"], reviewer.PROTOCOL, json.dumps(record)),
                )
                if result.rowcount != 1:
                    raise Duplicate

    def summary(self):
        with self.connect() as db:
            rows = db.execute(
                f"SELECT payload FROM pw_sessions_v1 WHERE protocol={self.param}",
                (reviewer.PROTOCOL,),
            )
            return report(json.loads(row[0]) for row in rows)

    def remove(self, sid):
        with self.connect() as db:
            result = db.execute(
                f"DELETE FROM pw_sessions_v1 WHERE session_id={self.param} AND protocol={self.param}",
                (sid, reviewer.PROTOCOL),
            )
            return result.rowcount == 1
