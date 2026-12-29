import json
from pathlib import Path
import tempfile
import unittest
from contextlib import redirect_stdout, redirect_stderr
from io import StringIO
from unittest.mock import patch
from plotwitness import Case, Input, evaluate, History, Ollama, Run
from plotwitness.history import demonstration, render
from plotwitness.lab import main, read_cases
from plotwitness.adapters import prompt


class Records(unittest.TestCase):
    def setUp(self):
        td = tempfile.TemporaryDirectory()
        self.addCleanup(td.cleanup)
        self.root = Path(td.name)
        self.db = self.root / "data.db"
        self.store = History(self.db)
        self.runs = demonstration()
        self.store.record_many("v", self.runs)

    def test_roundtrip(self):
        db = History(self.db)
        self.assertEqual(len(db.runs("v")), 3)
        info = db.snapshot("v", names=["Update", "Original"])
        self.assertEqual(len(info["rows"]), 24)
        self.assertEqual(info["versions"][0]["name"], "Update")
        out = self.root / "file.json"
        db.export("v", out, names=["Update", "Original"])
        self.assertEqual(json.loads(out.read_text(encoding="utf-8")), info)
        with self.assertRaises(ValueError):
            db.export("v", out)

    def test_atomicity(self):
        extra = Run(self.runs[1].rows, "extra")
        with self.assertRaises(ValueError):
            self.store.record_many("v", [extra, self.runs[0]])
        self.assertEqual(len(self.store.runs("v")), 3)
        self.store.record("v", extra)
        self.assertEqual(len(self.store.runs("v")), 4)

    def test_content_drift(self):
        def run(text, name):
            return evaluate([Case("id", "sv", text, "ok")], lambda x: "ok", name)

        self.store.record("questions", run("private sample 3284", "original"))
        with self.assertRaises(ValueError):
            self.store.record("questions", run("revised wording", "second"))
        self.assertNotIn(b"private sample 3284", self.db.read_bytes())
        self.store.record("questions", run("private sample 3284", "other"))
        self.assertNotIn("private sample", render(self.store.snapshot("questions")))

    def test_mismatch_and_alignment(self):
        with self.assertRaises(ValueError):
            self.store.record("v", Run(self.runs[0].rows[:-1], "missing"))
        self.store.record("v", Run(reversed(self.runs[0].rows), "reverse"))
        r = self.store.compare("v", "Original", "reverse")
        self.assertEqual(r.overall["losses"] + r.overall["gains"], 0)
        with self.assertRaises(ValueError):
            self.store.snapshot("v", names=["Original"] * 2)
        with self.assertRaises(ValueError):
            self.store.get("v", "wrong")

    def test_js_literal(self):
        name = "</script><script>alert(1)</script>"
        self.store.record("v", Run(self.runs[1].rows, name))
        html = render(self.store.snapshot("v"))
        self.assertNotIn(name, html)
        self.assertNotIn("%%HISTORY%%", html)
        self.assertIn("content-security-policy", html.lower())

    def test_jsonl(self):
        f = self.root / "cases.jsonl"
        example = dict(
            id="one",
            language="sv",
            text="xyz",
            expected="2",
            choices=["a", "b", "c", "d"],
        )
        f.write_text(json.dumps(example) + "\n")
        self.assertEqual(read_cases(f)[0].expected, "2")
        example["expected"] = "0"
        f.write_text(json.dumps(example))
        with self.assertRaises(ValueError):
            read_cases(f)

    def test_check_exit(self):
        args = [
            "check",
            "--db",
            str(self.db),
            "--series",
            "v",
            "--base",
            "Original",
            "--candidate",
            "Update",
        ]
        with redirect_stdout(StringIO()), redirect_stderr(StringIO()):
            self.assertEqual(main(args + ["--max-losses", "1"]), 1)
            self.assertEqual(main(args + ["--max-losses", "3"]), 0)
            self.assertEqual(main(args + ["--max-losses", "-1"]), 2)
            self.assertEqual(main(["list", "--db", str(self.root / "missing")]), 2)

    def test_callback_invariants(self):
        sample = Input("Passage\n\nQuestion", "en", "QA", ("A", "B", "C", "D"))
        self.assertIn("Passage: Passage\nQuestion: Question", prompt(sample))
        with self.assertRaises(ValueError):
            prompt(Input("abc", "en", "QA", ("X",)))
        with self.assertRaises(ValueError):
            Ollama("abc:cloud")
        with self.assertRaises(ValueError):
            Ollama("abc", port=70000)
        with patch.object(
            Ollama,
            "_post",
            return_value={"details": {"format": "gguf"}, "remote_host": "example"},
        ):
            with self.assertRaises(ValueError):
                Ollama("fake")
        with patch.object(
            Ollama,
            "_post",
            side_effect=[
                {"details": {"format": "gguf"}},
                {"response": '{"answer":"C"}', "done": True},
                {"response": '{"answer":"CC"}', "done": True},
                {"response": '{"answer":"B"}', "done": False},
            ],
        ):
            local = Ollama("model")
            self.assertEqual(local(sample), 3)
            with self.assertRaises(ValueError):
                local(sample)
            with self.assertRaises(ValueError):
                local(sample)


if __name__ == "__main__":
    unittest.main()
