"""Load a disposable copy of the desktop shell in the selected Electron binary."""

from pathlib import Path
import tempfile
import shutil
import sys
import subprocess
import json

root = Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as temp:
    stage = Path(temp)
    for name in ["main.cjs", "smoke.cjs", "icon.png"]:
        shutil.copy(root / name, stage / name)
    shutil.copy(root.parent / "site/index.html", stage / "index.html")
    config = json.loads((root / "package.json").read_text())
    config.update(main="smoke.cjs", name="plotwitness-smoke")
    (stage / "package.json").write_text(json.dumps(config))
    subprocess.run(
        [
            Path(sys.argv[1]).resolve(),
            *sys.argv[2:],
            f"--user-data-dir={stage / 'profile'}",
            stage,
        ],
        check=True,
        timeout=50,
    )
