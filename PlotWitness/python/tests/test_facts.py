import io, json, tempfile, unittest, sys
from contextlib import redirect_stdout, redirect_stderr
from pathlib import Path
from plotwitness.facts import audit, render, main

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "research"))
if (ROOT / "research" / "reviewer.py").is_file():
    import reviewer


def case():
    return dict(
        id="1",
        language="Arabic",
        question="متى؟",
        sources=dict(A="Noon", B="Late"),
        accepted=["12"],
        evidence=["A"],
        before=dict(answer="12", cite="A"),
        after=dict(answer="12", cite="B"),
    )


class FactsTests(unittest.TestCase):
    def test_baseline(self):
        r = audit([case()])["summary"]
        self.assertEqual((r["losses"], r["after"]["citation"]), (1, 1))

    def test_unanswerable(self):
        r = case()
        r.update(accepted=[], evidence=[], after=dict(answer="UNKNOWN", cite="NONE"))
        s = audit([r])["summary"]
        self.assertEqual(
            (s["before"]["unanswerable"], s["gains"], s["after"]["abstained"]),
            (1, 1, 1),
        )

    def test_wrong_and_missed(self):
        r = case()
        r.update(
            before=dict(answer="11", cite="A"),
            after=dict(answer="UNKNOWN", cite="NONE"),
        )
        s = audit([r])["outcomes"][0]
        self.assertEqual((s["before"], s["after"]), ("mismatch", "missed"))

    def test_bad_evidence(self):
        for v in (["C"], ["A", "A"], [], 1, [3]):
            with self.assertRaises(ValueError):
                audit([dict(case(), evidence=v)])

    def test_no_duplicates(self):
        with self.assertRaises(ValueError):
            audit([case(), case()])
        self.assertEqual(
            audit([case(), dict(case(), language="German")])["summary"]["n"], 2
        )

    def test_html(self):
        out = render([dict(case(), question="</script><img src=x>")])
        self.assertNotIn("</script><img", out)
        self.assertNotIn("%%FACTS%%", out)

    def test_command(self):
        with (
            tempfile.TemporaryDirectory() as d,
            redirect_stdout(io.StringIO()),
            redirect_stderr(io.StringIO()),
        ):
            p = Path(d) / "input.json"
            p.write_text(json.dumps([case()]))
            o = str(p.with_suffix(".html"))
            self.assertEqual(main([str(p), "--max-losses", "0", "--out", o]), 1)
            self.assertEqual(main([str(p), "--out", o]), 2)
            self.assertEqual(main([str(p), "--max-citation-errors", "1"]), 0)
            self.assertEqual(main([str(p), "--max-unsupported", "-1"]), 2)

    @unittest.skipUnless(
        (ROOT / "examples/facts").is_dir(), "Requires repository fixtures"
    )
    def test_frozen(self):
        def read(name):
            return json.loads(
                (ROOT / "examples/facts" / name).read_text(encoding="utf8")
            )

        self.assertEqual(audit(read("responses.json")), read("audit.json"))

    @unittest.skipUnless((ROOT / "research" / "reviewer.py").is_file(), "Requires research folder")
    def test_review(self):
        rows = [
            dict(
                id=k,
                mode="Plain" if i < 4 else "Linked",
                decision=a,
                ms=200,
                confidence="High",
                interrupted=False,
            )
            for i, (k, a, _) in enumerate(reviewer.KEYS)
        ]
        r = dict(format="plotwitness/trial-1", group=1, trials=rows)
        a = reviewer.summarize(r)
        self.assertEqual(a["Linked"]["correct"], 4)
        self.assertEqual(reviewer.aggregate([a])["mean_paired_difference_pp"], 0)
        rows[0]["decision"] = "Reject"
        self.assertEqual(
            reviewer.aggregate([reviewer.summarize(r)])["mean_paired_difference_pp"], 25
        )
        rows[0]["mode"] = "Linked"
        with self.assertRaises(ValueError):
            reviewer.summarize(r)
