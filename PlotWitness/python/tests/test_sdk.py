import csv
import json
import random
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from itertools import product
from pathlib import Path

from plotwitness import Case, Policy, Row, Run, compare, compare_files, evaluate
from plotwitness.__main__ import main
from plotwitness.stats import holm, paired_p


class Tests(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.tmp = Path(td.name)
        self.a = self.tmp / "a.csv"
        self.b = self.tmp / "b.csv"
        self.rows = [Row("private-id", "sv", "ok", "ok"), Row("z", "en", "yes", "no")]
        self.other = [
            Row("z", "en", "yes", "yes"),
            Row("private-id", "sv", "ok", "bad"),
        ]
        Run(self.rows).write(self.a)
        Run(self.other).write(self.b)

    def test_exact_oracle(self):
        rng = random.Random(44)
        for size in range(10):
            for _ in range(15):
                xs = [rng.randint(-5, 5) for i in range(size)]
                extreme = sum(
                    abs(sum(a * b for a, b in zip(xs, s))) >= abs(sum(xs))
                    for s in product([-1, 1], repeat=size)
                )
                self.assertEqual(paired_p(xs), extreme / (2**size), xs)
        self.assertEqual(paired_p([1] * 10), 2 / 1024)
        self.assertEqual(paired_p([0, 2, -2]), 1)

    def test_adjustment(self):
        self.assertEqual(holm([0.05, 0.001, 0.02, 0.99]), [0.1, 0.004, 0.06, 0.99])
        self.assertEqual(holm([0.5, 0.5, 0.5]), [1, 1, 1])

    def test_passage_dependence(self):
        a, b = [], []
        for i in range(16):
            a.append(Row("01", str(i), "a", "a"))
            b.append(Row("01", str(i), "a", "b"))
        report = compare(Run(a), Run(b))
        self.assertEqual(report.overall["p"], 1)
        self.assertEqual(report.overall["blocks"], 1)
        self.assertEqual(report.overall["losses"], 16)

    def test_baseline_and_gates(self):
        r = compare_files(self.a, self.b)
        self.assertTrue(r.passed)
        self.assertEqual(
            (r.overall["delta_pp"], r.overall["losses"], r.overall["gains"]), (0, 1, 1)
        )
        self.assertTrue(compare_files(self.a, self.b, policy=Policy(1, 0, 100)).passed)
        r = compare_files(self.a, self.b, policy=Policy(0, 0, 5))
        self.assertEqual(
            [x["rule"] for x in r.failures], ["max_losses", "max_slice_drop_pp"]
        )
        self.assertEqual(r.failures[1]["language"], "sv")
        with self.assertRaises(ValueError):
            compare_files(
                self.a, self.b, policy=Policy(max_slice_drop_pp=1, min_slice_size=5)
            )

    def test_thresholds(self):
        for kwargs in (
            {"max_losses": -1},
            {"max_drop_pp": float("nan")},
            {"max_slice_drop_pp": 101},
            {"min_slice_size": 0},
        ):
            with self.assertRaises(ValueError):
                Policy(**kwargs)
        r = compare(
            Run(self.rows),
            Run([self.rows[1], self.other[1]]),
            policy=Policy(max_drop_pp=49.99),
        )
        self.assertFalse(r.passed)
        self.assertEqual(r.failures[0]["actual"], 50)

    def test_bad_coverage(self):
        a, b = self.rows
        for other in (
            [b],
            [b, a, Row("3", "sv", "a", "b")],
            [b, Row(a.id, "sv", "different", "ok")],
            [a, Row("z", "en", "yes", "no", block="other")],
        ):
            with self.assertRaises(ValueError):
                compare(Run(self.rows), Run(other))
        for bad in ([], [a, a], [Row("a", "fr", "", "a")], [Row("x", "en", "y", None)]):
            with self.assertRaises(ValueError):
                Run(bad)

    def test_normalization_and_blank(self):
        r = compare(
            Run([Row(" a ", "sv", "å", "a\u030a")]), Run([Row("a", "sv", "å", " ")])
        )
        self.assertEqual(r.overall["losses"], 1)
        self.assertEqual(r.pairs[0].b, "")

    def test_no_answer_leak(self):
        cases = [Case("secret", "en", "question", "2", choices=("x", "y"))]

        def predict(x):
            self.assertFalse(hasattr(x, "expected"))
            self.assertFalse(hasattr(x, "id"))
            self.assertEqual(x.choices, ("x", "y"))
            return 2

        a = evaluate(cases, predict)
        self.assertEqual(compare(a, a).overall["both"], 1)
        with self.assertRaises(ValueError):
            compare(a, evaluate([Case("secret", "en", "changed", "2")], lambda x: 2))

    def test_csv_errors(self):
        for text in [
            "",
            "id,language,expected,prediction\nx,fr,yes",
            "id,language,expected,expected,prediction\nx,en,a,b,c",
            "id,language,expected,prediction,score1\nx,en,1,1,.8",
            "id,language,expected,prediction,score1,score2,score3,score4\nx,en,1,2,1,0,0,0",
        ]:
            self.a.write_text(text, encoding="utf8")
            with self.assertRaises((csv.Error, ValueError)):
                Run.read(self.a)
        with self.assertRaises(ValueError):
            Run.read(self.b, blocks={"z": "abc"})

    def test_opt_in_and_escape(self):
        question = "unshared text"
        a = evaluate(
            [Case("private-id", "sv", question, "x")],
            lambda x: "</script><script>alert(1)</script>",
        )
        r = compare(a, a)
        p = self.tmp / "view.html"
        r.write_html(p)
        page = p.read_text(encoding="utf8")
        self.assertNotIn(question, page)
        self.assertNotIn("<script>alert", page)
        self.assertIn("private-id", page)
        self.assertNotIn("private-id", json.dumps(r.as_dict()))
        self.assertNotIn("alert", json.dumps(r.as_dict()))
        self.assertNotIn("%%PAYLOAD%%", page)
        r.write_html(p, include_text=True)
        self.assertIn(question, p.read_text(encoding="utf8"))

    def test_exit_codes_and_files(self):
        args = [str(self.a), str(self.b)]
        with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
            self.assertEqual(main(args), 0)
            report = self.tmp / "check.json"
            self.assertEqual(
                main(args + ["--max-losses", "0", "--json", str(report)]), 1
            )
            self.assertEqual(main(args + ["--max-drop-pp", "nan"]), 2)
            self.assertEqual(main(args + ["--json", args[1]]), 2)
            self.assertEqual(main(args + ["--max-slice-drop-pp", "0"]), 1)
        self.assertFalse(json.loads(report.read_text())["passed"])
        self.assertNotIn("private-id", report.read_text())

    def test_blocks(self):
        Run(self.rows).write(self.a, desktop=True)
        Run(self.other).write(self.b, desktop=True)
        blocks = {"z": "same", "private-id": "same"}
        r = compare_files(self.a, self.b, blocks=blocks)
        self.assertEqual((r.overall["blocks"], r.overall["informative"]), (1, 0))
        self.assertEqual(r.overall["p"], 1)
        grouped = Run(self.rows)
        grouped.write(self.a, desktop=True)
        self.assertEqual(Run.read(self.a).rows, grouped.rows)


if __name__ == "__main__":
    unittest.main()
