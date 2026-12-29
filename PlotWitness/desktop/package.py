"""Bundle the same local build with pinned Electron runtimes on a Unix build host."""

import argparse
from check_macos import check_macos
import hashlib
import json
from pathlib import Path
import plistlib
import shutil
import stat
import subprocess
import tempfile
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
VERSION = json.loads((HERE / "package.json").read_text())["version"]
ELECTRON = "45.8.2"
TARGETS = {
    "win32-x64": (
        "Windows-x64",
        "PlotWitness.exe",
        "995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3",
    ),
    "linux-x64": (
        "Linux-x64",
        "PlotWitness",
        "fac4e412c83c71d4fe78c098aba46486db84e76e7511bce28dfe914ee2c737a3",
    ),
    "darwin-arm64": (
        "macOS-AppleSilicon",
        "PlotWitness.app",
        "4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e",
    ),
    "darwin-x64": (
        "macOS-Intel",
        "PlotWitness.app",
        "5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f",
    ),
}


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def get_runtime(options, key):
    name = f"electron-v{ELECTRON}-{key}.zip"
    path = options.cache / name
    if not path.exists() and options.download:
        url = (
            f"https://github.com/electron/electron/releases/download/v{ELECTRON}/{name}"
        )
        with tempfile.TemporaryDirectory(dir=options.cache) as temp:
            temp_file = Path(temp) / name
            with (
                urllib.request.urlopen(url, timeout=300) as r,
                temp_file.open("wb") as f,
            ):
                shutil.copyfileobj(r, f)
            if digest(temp_file) != TARGETS[key][2]:
                raise ValueError(f"Bad download for {key}")
            temp_file.rename(path)
    if not path.exists():
        raise FileNotFoundError(f"Supply {path} or use --download")
    if digest(path) != TARGETS[key][2]:
        raise ValueError(f"Unexpected runtime digest for {key}")
    return path


def verify(archive, key, html):
    label, entry, _ = TARGETS[key]
    folder = f"PlotWitness-{label}/"
    mac = key.startswith("darwin")
    with zipfile.ZipFile(archive) as z:

        def require(condition):
            if not condition:
                raise ValueError(f"{key} package verification failed")

        require(z.testzip() is None)
        exe = folder + entry + ("/Contents/MacOS/Electron" if mac else "")
        with z.open(exe) as f:
            start = f.read(32)
        if mac:
            require(start[:4] == bytes.fromhex("cffaedfe"))
            require(
                int.from_bytes(start[4:8], "little")
                == (0x0100000C if "arm64" in key else 0x01000007)
            )
            require(any(stat.S_ISLNK(f.external_attr >> 16) for f in z.infolist()))
            require(
                folder + entry + "/Contents/_CodeSignature/CodeResources"
                in z.namelist()
            )
        elif key.startswith("win"):
            with z.open(exe) as f:
                header = f.read(64)
                f.seek(int.from_bytes(header[60:64], "little"))
                require(header[:2] == b"MZ" and f.read(6) == b"PE\x00\x00\x64\x86")
        else:
            require(start[:5] == b"\x7fELF\x02" and start[18:20] == b"\x3e\x00")
        if not key.startswith("win"):
            require(z.getinfo(exe).external_attr >> 16 & 0o111)
        res = folder + ("PlotWitness.app/Contents/Resources/" if mac else "resources/")
        require(res + "default_app.asar" not in z.namelist())
        require(
            z.read(res + "app/index.html")
            == z.read(folder + "PlotWitness.html")
            == html.read_bytes()
        )
        for name in ["package.json", "main.cjs", "icon.png"]:
            require(z.read(res + "app/" + name) == (HERE / name).read_bytes())
        for name in [
            "NOTICE",
            "LICENSE",
            "LICENSES.chromium.html",
            "THIRD-PARTY-NOTICES.txt",
            "START-HERE.txt",
        ]:
            require(z.getinfo(folder + name).file_size > 0)


def package(options, key):
    label, entry, _ = TARGETS[key]
    mac = key.startswith("darwin")
    runtime = get_runtime(options, key)
    html = PROJECT / "site/index.html"
    target = options.out / f"PlotWitness-{VERSION}-{label}.zip"
    with tempfile.TemporaryDirectory(dir=options.out) as temp:
        stage = Path(temp) / f"PlotWitness-{label}"
        subprocess.run(["unzip", "-qo", runtime, "-d", stage], check=True)
        if mac:
            app = stage / entry
            (stage / "Electron.app").rename(app)
            resource = app / "Contents/Resources"
            # Electron's helper bundles infer the binary name on macOS. Make it explicit for signing tools.
            for helper in (app / "Contents/Frameworks").glob("Electron Helper*.app"):
                info = helper / "Contents/Info.plist"
                metadata = plistlib.loads(info.read_bytes())
                metadata["CFBundleExecutable"] = helper.stem
                if not (helper / "Contents/MacOS" / helper.stem).is_file():
                    raise ValueError(f"No binary for {helper.name}")
                info.write_bytes(plistlib.dumps(metadata))
            info = app / "Contents/Info.plist"
            plist = plistlib.loads(info.read_bytes())
            plist.update(
                CFBundleName="PlotWitness",
                CFBundleDisplayName="PlotWitness",
                CFBundleIdentifier="se.nabil.plotwitness",
                CFBundleShortVersionString=VERSION,
                CFBundleVersion=VERSION,
                CFBundleIconFile="PlotWitness.icns",
            )
            info.write_bytes(plistlib.dumps(plist))
            shutil.copyfile(HERE / "icon.icns", resource / "PlotWitness.icns")
            note = "This development build is ad hoc signed. It has no Developer ID signature or Apple notarization. macOS may block it."
        else:
            resource = stage / "resources"
            (stage / ("electron.exe" if key.startswith("win") else "electron")).rename(
                stage / entry
            )
            note = (
                "Windows may show a warning for this unsigned development build."
                if key.startswith("win")
                else "Run ./PlotWitness from the extracted directory. Use a graphical session with GTK and Chromium sandbox support."
            )
        (resource / "default_app.asar").unlink(missing_ok=True)
        appdir = resource / "app"
        appdir.mkdir()
        for name in ["package.json", "main.cjs", "icon.png"]:
            shutil.copyfile(HERE / name, appdir / name)
        shutil.copyfile(html, appdir / "index.html")
        shutil.copyfile(html, stage / "PlotWitness.html")
        for name in ["NOTICE", "THIRD-PARTY-NOTICES.txt"]:
            shutil.copyfile(PROJECT / name, stage / name)
        (stage / "START-HERE.txt").write_text(
            f"""PlotWitness {VERSION}  |  {label}  |  Desktop test build

Extract the entire ZIP into a new folder. Keep the files together.
Open {entry} to start. {note}

If your system blocks the application, open PlotWitness.html in a desktop
browser. Leave operating system protections enabled. The HTML has the same
analysis features and bundled data. Neither version needs an account.

Select Evidence for source checks or Reviewer study for eight practice tasks.
Start with Questions. A green plus means the second model gained a correct
answer. A red minus means it lost one. Select a row and language to see
the evidence. Choose a language column or use All 16 to see every translation.
Check predictions grades your CSV against the included answer key.
The Answer order tab compares two mT0 models on a separate sample of
64 questions in 16 languages. Switch between Pilot and Replication for the
two sets of 32. Select a layout to move the answers. In Questions, the
p column uses Holm adjustment by language, with a separate pooled test.
Expand Answer positions for option frequencies in the full study.
The top-left selector switches studies. Open pair compares two local runs.
Use Save report for an HTML summary. Keep your original CSV files.

Open Run history to compare four systems on the same 1,024 cases.
Use Quick start inside Run history for the Python commands. The history
workspace is in English. Open run file accepts JSON exported by the SDK.
The app reads saved results and does not download or run models. Source
links open in an external browser. There is no automatic updater.
See NOTICE, THIRD-PARTY-NOTICES.txt and the Electron license files.
""",
            encoding="utf8",
        )
        if mac:
            subprocess.run(
                [options.sign_tool, "sign", "--timestamp-url", "none", app], check=True
            )
            check_macos(app / "Contents")
            if shutil.which("codesign"):
                subprocess.run(
                    ["codesign", "--verify", "--deep", "--strict", app], check=True
                )
        archive = Path(temp) / target.name
        subprocess.run(
            ["zip", "-q", "-1", "-r", "-y", archive, stage.name], cwd=temp, check=True
        )
        verify(archive, key, html)
        archive.replace(target)
        print(f"Verified {target.name}  {digest(target)}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument(
        "--download",
        action="store_true",
        help="Fetch any missing runtime from the official release",
    )
    parser.add_argument("--target", action="append", choices=TARGETS)
    parser.add_argument("--sign-tool", default="rcodesign")
    args = parser.parse_args()
    args.cache = args.cache.resolve()
    args.out = args.out.resolve()
    for folder in (args.cache, args.out):
        folder.mkdir(parents=True, exist_ok=True)
    if json.loads((PROJECT / "package.json").read_text())["version"] != VERSION:
        raise ValueError("Version mismatch")
    for platform in args.target or TARGETS:
        package(args, platform)
