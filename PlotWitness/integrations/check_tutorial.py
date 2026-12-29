"""Run the exact Python blocks in the tutorial using a temporary directory."""
import os
import re
import sys
import html
import json
from pathlib import Path
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
page = (root / "lab/tutorial.html").read_text(encoding="utf-8")
blocks = re.findall(r'<code id="(?:python|assertions)">(.*?)</code>', page, re.S)
assert len(blocks) == 2
with TemporaryDirectory() as folder:
    here = Path.cwd()
    try:
        os.chdir(folder)
        scope = {}
        for block in blocks:
            exec(html.unescape(block), scope)
        for label in ["before", "after"]:
            with open(label+".json", encoding="utf-8") as f:
                assert json.load(f) == scope[label].to_dict()
        print("Tutorial checks passed on the exported Altair chart pair.")
    finally:
        os.chdir(here)
