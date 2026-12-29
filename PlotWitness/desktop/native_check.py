"""Run smoke.cjs with the verified runtime for this host. Never installs the app."""

from pathlib import Path
import platform
import os
import re
from contextlib import contextmanager
import argparse
import tempfile
import zipfile
import subprocess
import sys
from package import get_runtime, HERE


@contextmanager
def linux_ci_profile(executable):
    """Allow Chromium's user namespace sandbox for one temporary test binary."""
    if not (sys.platform == "linux" and os.environ.get("GITHUB_ACTIONS") == "true"
            and os.environ.get("PW_CI_PROFILE") == "1"):
        yield
        return
    path = str(executable.resolve())
    if not re.fullmatch(r"/tmp/tmp[a-zA-Z0-9_]+/electron", path):
        raise ValueError("Unexpected temporary path")
    policy = (
        "abi <abi/4.0>,\n"
        f"profile pw-test-{os.getpid()} {path} flags=(unconfined) {{\n"
        "  userns,\n"
        "}\n"
    )
    def profile(action):
        subprocess.run(["sudo", "-n", "apparmor_parser", action],
                       input=policy, text=True, check=True)
    profile("-a")
    try:
        yield
    finally:
        profile("-R")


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
            extra = [
                "--ozone-platform=headless",
                "--disable-gpu",
                "--disable-dev-shm-usage",
            ]
        with linux_ci_profile(executable):
            subprocess.run(
                [sys.executable, HERE / "smoke.py", executable, *extra], check=True
            )


if __name__ == "__main__":
    main()
