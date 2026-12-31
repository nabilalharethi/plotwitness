import tempfile
import unittest
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "research/data"))
from pairs import connect, load, report


class TestWarehouse(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.csv = Path(folder.name) / "sample.csv"
        self.path = self.csv.with_suffix(".sqlite3")
        self.db = connect(self.path)
        self.addCleanup(self.db.close)

    def test_roundtrip(self):
        self.csv.write_text('\ufeffcase,question,before,after,segment\nx,q,1,0,"a,b"\ny,q,0,1,العربية\n', encoding="utf-8")
        self.assertEqual(load(self.db, self.csv, "A"), 2)
        with self.assertRaises(ValueError):
            load(self.db, self.csv, "A")
        load(self.db, self.csv, "B")
        reopened = connect(self.path)
        self.addCleanup(reopened.close)
        data = report(reopened, "B")
        self.assertEqual(data["questions"], 1)
        self.assertEqual([(x["label"], x["loss"], x["gain"]) for x in data["groups"]],
                         [("a,b", 1, 0), ("العربية", 0, 1)])

    def test_late_error_rolls_back(self):
        data = "case,question,before,after\n" + "".join(f"{i},q,1,0\n" for i in range(5000))
        for bad in ["0,q,1,0", "y,q,2,1", "y,,0,1", "y,q,1,0,0"]:
            self.csv.write_text(data + bad)
            with self.assertRaises(ValueError):
                load(self.db, self.csv, "retry")
            for table in ("pw_runs", "pw_pairs"):
                self.assertEqual(self.db.execute("SELECT COUNT(*) FROM " + table).fetchone()[0], 0)
        self.csv.write_text(data)
        load(self.db, self.csv, "retry")
        self.assertEqual(report(self.db, "retry")["groups"][0]["loss"], 5000)

    def test_empty_and_mismatched_names(self):
        for bad in ["case,question,before,after\n", 'case,"question,before",after\nx,q,1,0']:
            self.csv.write_text(bad)
            with self.assertRaises(ValueError):
                load(self.db, self.csv, "none")
        with self.assertRaises(ValueError):
            report(self.db, "none")


if __name__ == "__main__":
    unittest.main()
