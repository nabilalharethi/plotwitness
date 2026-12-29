"""Run smoke.cjs with the verified runtime for this host. Never installs the app."""

from pathlib import Path
import platform
import stat
import os
import argparse
import tempfile
import zipfile
import subprocess
import sys
from package import get_runtime, HERE


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--download", action="store_true")
    args = parser.parse_args()
    args.cache = args.cache.resolve()
    args.cache.mkdir(parents=True, exist_ok=True)
    arch = {"amd64": "x64", "x86_64": "x64", "arm64": "arm64", "aarch64": "arm64"}.get(
        platform.machine().lower()
    )
    platform_key = sys.platform + "-" + str(arch)
    if platform_key not in {"win32-x64", "darwin-x64", "darwin-arm64", "linux-x64"}:
        parser.error("This host does not match a desktop target")
    archive = get_runtime(args, platform_key)
    with tempfile.TemporaryDirectory() as output:
        root = Path(output)
        extra = []
        if sys.platform == "win32":
            with zipfile.ZipFile(archive) as z:
                z.extractall(root)
            executable = root / "electron.exe"
        elif sys.platform == "darwin":
            subprocess.run(["ditto", "-x", "-k", archive, root], check=True)
            executable = root / "Electron.app/Contents/MacOS/Electron"
        else:
            subprocess.run(["unzip", "-qo", archive, "-d", root], check=True)
            executable = root / "electron"
            # Ubuntu runners restrict unprivileged user namespaces. Reuse
            # Chrome's system-managed helper in this disposable extraction.
            # Never elevate the downloaded archive or turn sandboxing off.
            if os.environ.get("GITHUB_ACTIONS") == "true":
                helper = Path("/opt/google/chrome/chrome-sandbox")
                if helper.is_file():
                    info = helper.stat()
                    if info.st_uid == 0 and info.st_mode & stat.S_ISUID:
                        link = root / "chrome-sandbox"
                        link.unlink(missing_ok=True)
                        link.symlink_to(helper)
            extra = [
                "--ozone-platform=headless",
                "--disable-gpu",
                "--disable-dev-shm-usage",
            ]
        subprocess.run(
            [sys.executable, HERE / "smoke.py", executable, *extra], check=True
        )


if __name__ == "__main__":
    main()
