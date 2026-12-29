"""Temporary databases only. The PostgreSQL URL must belong to a disposable CI service."""

import json
import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path
from uuid import uuid4

from app import MAX_BYTES, ROOT, create_app
from cohort import report, reviewer, simulated
from fastapi.testclient import TestClient

TOKEN = "temporary-test-access-key-" + "0" * 24
HEADERS = {"Authorization": "Bearer " + TOKEN}


def fresh():
    return dict(next(simulated()), session_id=str(uuid4()))


class Database(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.database = str(Path(tmp.name) / "scratch.sqlite3")
        self.connect()

    def connect(self):
        self.client = TestClient(
            create_app(self.database, TOKEN),
            base_url="http://127.0.0.1",
            headers=HEADERS,
        )
        self.addCleanup(self.client.close)

    def send(self, *records):
        return self.client.post(
            "/api/sessions", json={"sessions": records, "authorized": True}
        )

    def read(self):
        response = self.client.get("/api/summary")
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_browser_isolated_from_research_console(self):
        html = self.client.get("/")
        self.assertNotIn(TOKEN, html.text)
        self.assertIn('data-server="on"', html.text)
        self.assertIn("connect-src 'self'", html.text)
        self.assertEqual(html.headers["cache-control"], "no-store")
        self.assertEqual(
            self.client.get("/", headers={"host": "example.invalid"}).status_code, 400
        )
        static = (ROOT / "site/atlas.html").read_text(encoding="utf-8")
        self.assertIn('data-server="off"', static)
        self.assertIn("connect-src 'none'", static)

    def test_authentication(self):
        for route in ["sessions", "withdraw", "summary"]:
            request = self.client.get if route == "summary" else self.client.post
            self.assertEqual(
                request("/api/" + route, headers={"Authorization": ""}).status_code, 401
            )
            self.assertEqual(
                request(
                    "/api/" + route, headers={"Authorization": "Bearer bad"}
                ).status_code,
                401,
            )
        self.assertIsNone(self.read()["mean_paired_difference_pp"])

    def test_whitelist_and_validation(self):
        sample = fresh()
        self.assertEqual(
            self.client.post("/api/sessions", json={"sessions": [sample]}).status_code,
            422,
        )
        for malformed in [
            dict(sample, name="private"),
            dict(sample, protocol="unknown"),
            dict(sample, group=True),
            dict(sample, trials=sample["trials"][:7]),
            dict(sample, session_id="manual"),
            None,
            {},
        ]:
            res = self.send(sample, malformed)
            self.assertEqual(res.status_code, 422)
            self.assertNotIn("private", res.text)
        for update in [
            {"ms": -1},
            {"ms": 2**53},
            {"source": "private"},
            {"mode": "Wrong"},
            {"interrupted": 1},
            {"decision": "Maybe"},
            {"id": "B4"},
        ]:
            malformed = deepcopy(sample)
            malformed["trials"][0].update(update)
            self.assertEqual(self.send(sample, malformed).status_code, 422)
        self.assertEqual(self.read()["sessions"], 0)

    def test_bounds_and_json(self):
        def send(body, kind="application/json"):
            return self.client.post(
                "/api/sessions", content=body, headers={"Content-Type": kind}
            )

        self.assertEqual(send(b"{").status_code, 422)
        self.assertEqual(send(b"[]", "text/plain").status_code, 415)
        self.assertEqual(send(b" " * (MAX_BYTES + 1)).status_code, 413)
        self.assertEqual(self.send(*([fresh()] * 101)).status_code, 422)
        body = (
            '{"authorized":false,"authorized":true,"sessions":['
            + json.dumps(fresh())
            + "]}"
        )
        self.assertEqual(send(body).status_code, 422)

    def test_scoring_and_privacy(self):
        rows = list(simulated())
        expected = reviewer.analyze(rows)
        example = json.loads(
            (ROOT / "research/atlas/example.json").read_text(encoding="utf-8")
        )
        self.assertEqual(example, dict(report(rows), source="simulation"))
        self.assertEqual(self.send(*rows).status_code, 201)
        result = self.read()
        self.assertEqual(result, dict(example, source="local"))
        self.assertAlmostEqual(
            result["mean_paired_difference_pp"], expected["mean_paired_difference_pp"]
        )
        self.assertEqual(sum(sum(row) for row in result["pairs"]), len(rows))
        self.assertEqual(result["group_counts"], [12] * 4)
        self.assertEqual(result["items"]["A1"]["Linked"], [15, 24])
        self.assertNotIn(rows[0]["session_id"], json.dumps(result))
        self.assertNotIn("trials", result)

    def test_atomic_duplicate_and_withdrawal(self):
        first, second = fresh(), fresh()
        self.assertEqual(self.send(first, first).status_code, 409)
        self.assertEqual(self.read()["sessions"], 0)
        self.assertEqual(self.send(first).status_code, 201)
        altered = deepcopy(first)
        altered["trials"][0]["ms"] += 9
        self.assertEqual(self.send(second, altered).status_code, 409)
        self.connect()
        self.assertEqual(self.read()["sessions"], 1)

        def withdraw(sid, confirm=True):
            return self.client.post(
                "/api/withdraw", json={"session_id": sid, "confirm": confirm}
            )

        self.assertEqual(withdraw(first["session_id"], False).status_code, 422)
        self.assertEqual(withdraw(second["session_id"]).status_code, 404)
        self.assertEqual(withdraw(first["session_id"]).status_code, 200)
        self.assertEqual(self.read()["sessions"], 0)

    def test_concurrent_retries(self):
        record = fresh()
        with ThreadPoolExecutor(max_workers=3) as pool:
            codes = list(pool.map(lambda _: self.send(record).status_code, range(3)))
        self.assertEqual(sorted(codes), [201, 409, 409])
        self.assertEqual(self.read()["sessions"], 1)


@unittest.skipUnless(
    os.getenv("PW_DISPOSABLE_TEST_PG"), "No disposable PostgreSQL service"
)
class Postgres(Database):
    def setUp(self):
        self.database = os.environ["PW_DISPOSABLE_TEST_PG"]
        import psycopg

        # Derive a unique schema so tests never clear an existing collection.
        from psycopg.conninfo import conninfo_to_dict

        self.assertEqual(conninfo_to_dict(self.database)["dbname"], "atlas_ci")
        schema = "test_" + uuid4().hex
        with psycopg.connect(self.database) as conn:
            conn.execute("CREATE SCHEMA " + schema)
        self.addCleanup(self.drop, self.database, schema)
        self.database += "?options=-csearch_path%3D" + schema
        self.connect()

    @staticmethod
    def drop(url, schema):
        import psycopg

        with psycopg.connect(url) as conn:
            conn.execute("DROP SCHEMA " + schema + " CASCADE")


if __name__ == "__main__":
    unittest.main()
