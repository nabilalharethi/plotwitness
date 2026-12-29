"""The same task definitions drive the browser and the research importer."""
import json
import sys
import unittest
from pathlib import Path
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "research"))
import reviewer


def session(group=1):
    rows = []
    for i in range(8):
        item, answer, _ = reviewer.KEYS[(i + 4 * (group > 2)) % 8]
        rows.append(dict(id=item, mode=("Plain", "Linked")[(group - 1 + i // 4) % 2],
                         decision=answer, confidence="High", ms=1510, interrupted=False))
    return dict(format="plotwitness/trial-2", protocol=reviewer.PROTOCOL, group=group,
                session_id=str(uuid4()), trials=rows)


class SessionTests(unittest.TestCase):
    def test_orders_and_independent_sessions(self):
        batch = [session(i) for i in range(1, 5)] + [session()]
        results = reviewer.analyze(batch)
        self.assertEqual(results["group_counts"], [2, 1, 1, 1])
        self.assertEqual(results["paired_differences_pp"], [0] * 5)
        for scores in results["results"]:
            self.assertEqual(scores["Plain"]["correct"], 4)
            self.assertEqual(scores["Linked"]["correct"], 4)
        self.assertNotIn(batch[0]["session_id"], json.dumps(results))

    def test_copied_or_changed_session(self):
        s = session()
        for other in (s, dict(session(3), session_id=s["session_id"])):
            with self.assertRaisesRegex(ValueError, "Duplicate session"):
                reviewer.analyze([s, other])

    def test_legacy_and_mixed_copies(self):
        s = session()
        old = dict(format="plotwitness/trial-1", group=1, trials=s["trials"])
        self.assertEqual(reviewer.analyze([old])["legacy_sessions"], 1)
        for other in [s, dict(old, notes="extra")]:
            for pair in [[old, other], [other, old]]:
                with self.assertRaisesRegex(ValueError, "Duplicate legacy"):
                    reviewer.analyze(pair)

    def test_reject_invalid_sessions(self):
        s = session()
        for invalid in [None, dict(s, protocol="unknown"), dict(s, session_id="manual"),
                        dict(s, group=True), dict(s, trials=s["trials"][:7]),
                        dict(s, trials=[{}]*8), dict(s, trials=s["trials"][::-1])]:
            with self.assertRaises(ValueError):
                reviewer.analyze([invalid])
