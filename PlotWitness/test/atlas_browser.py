"""Exercise static, embedded and locally served Atlas pages using generated data."""

import csv
import json
import os
import socket
import sys
import tempfile
import threading
import time
import xml.etree.ElementTree as ET
from pathlib import Path

import uvicorn
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "research/server"))
from app import create_app
from cohort import simulated


def download(page, selector, filename):
    with page.expect_download() as downloaded:
        page.locator(selector).click()
    downloaded.value.save_as(filename)
    return filename.read_text(encoding="utf-8")


def atlas(page, tmp):
    external = []
    page.on(
        "request",
        lambda r: external.append(r.url) if r.url.startswith("https:") else None,
    )
    page.goto((ROOT / "site/atlas.html").as_uri())
    expect(page.locator("#grid td")).to_have_count(1024)
    expect(page.locator("#story")).to_contain_text("Only 19")
    expect(page.locator("#detail")).to_contain_text("B006 · English")
    expect(page.locator("#detail .chosen")).to_have_text(["D", "A", "B", "C"])
    expect(page.locator("#legend b")).to_have_text(["258", "258", "19", "489"])
    page.locator("#lens").click()
    expect(page.locator("#lens")).to_have_attribute("aria-pressed", "true")
    page.locator("[data-k=gain]").click()
    expect(page.locator("#gridCase")).to_contain_text("Gained")
    page.locator("#grid [aria-pressed=true]").press("ArrowDown")
    expect(page.locator("#detail")).to_contain_text("Swedish")
    page.locator("#language").select_option("Arabic")
    expect(page.locator("#grid td")).to_have_count(64)
    page.locator("#model").select_option("mT0-base")
    page.locator("#language").select_option("")
    expect(page.locator("#story")).to_contain_text("354")
    expect(page.locator("#story")).to_contain_text("321")
    page.locator("#clear").click()
    svg = download(page, "#save", tmp / "model.svg")
    assert (
        ET.fromstring(svg).tag.endswith("svg")
        and "B006" in svg
        and "<script" not in svg
    )
    rows = list(csv.DictReader(download(page, "#csv", tmp / "export.csv").splitlines()))
    assert len(rows) == 1024 and rows[0]["question"] == "B006"
    page.click("#intervalTab")
    page.select_option("#intervalSource", "mT0-small")
    expect(page.locator("#intervalStory")).to_contain_text("64 source questions")
    expect(page.locator("#intervalPlot")).to_contain_text("50.39%")
    expect(page.locator("#intervalPlot svg")).to_have_count(2)
    svg = download(page, "#save", tmp / "intervals.svg")
    assert ET.fromstring(svg).tag.endswith("svg") and "1729" in svg
    page.select_option("#level", label="99%")
    page.select_option("#intervalLang", "English")
    page.select_option("#intervalPair", "2,4")
    expect(page.locator("#intervalStory")).to_contain_text("64 cases")
    sample = tmp / "pairs.csv"
    download(page, "#pairsTemplate", sample)
    page.set_input_files("#pairsFile", sample)
    expect(page.locator("#intervalStory")).to_contain_text("Imported pairs")
    data = download(page, "#intervalCsv", tmp / "intervals.csv")
    change, flips = list(csv.DictReader(data.splitlines()))
    assert float(flips["observed"]) == 50.390625 and change["confidence_percent"] == "99"
    sample.write_text("case,question,before,after\nid,q,0,2\n", encoding="utf-8")
    page.set_input_files("#pairsFile", sample)
    expect(page.locator("#intervalError")).to_contain_text("Import failed")
    expect(page.locator("#intervalPlot")).to_contain_text("50.39%")
    page.select_option("#intervalSource", "mT0-base")
    page.locator("#studyTab").click()
    page.locator("#databaseTab").click()
    expect(page.locator("#dbOverview")).to_contain_text("50.4%")
    page.locator("#dbQuery").fill("Swedish")
    expect(page.locator("#dbList button")).to_have_count(1)
    page.locator("#dbList button").click()
    expect(page.locator("#dbN")).to_contain_text("64 cases")
    download(page, "#dbExport", tmp / "segments.json")
    page.locator("#dbFile").set_input_files(tmp / "segments.json")
    expect(page.locator("#dbSource")).to_contain_text("Imported summary")
    expect(page.locator("#dbList button")).to_have_count(16)
    page.locator("#dbFile").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b"{}"})
    expect(page.locator("#dbAlert")).to_contain_text("Could not open")
    expect(page.locator("#dbList button")).to_have_count(16)
    page.locator("#studyTab").click()
    expect(page.locator("#local")).to_be_hidden()
    expect(page.locator("#source")).to_contain_text("Simulation only")
    expect(page.locator("#pairLegend b")).to_have_text(["17", "12", "19"])
    figure = download(page, "#save", tmp / "study.svg")
    assert "SIMULATION ONLY" in figure and ET.fromstring(figure).tag.endswith("svg")
    for width in [320, 390, 768, 1024]:
        page.set_viewport_size({"width": width, "height": 900})
        for tab in ["#orderTab", "#intervalTab", "#databaseTab", "#studyTab"]:
            page.locator(tab).click()
            assert page.evaluate(
                "document.documentElement.scrollWidth <= innerWidth"
            ), (tab, width)
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto((ROOT / "site/index.html").as_uri())
    page.locator("#atlas").click()
    frame = page.frame_locator("#runViewer iframe")
    expect(frame.locator("#trace circle")).to_have_count(4)
    frame.locator("#close").click()
    expect(page.locator("#runViewer")).to_have_count(0)
    assert not external, external


def local_console(page, tmp):
    token = "local-demo-key-for-isolated-simulation"
    app = create_app(str(tmp / "test.sqlite3"), token)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        server = uvicorn.Server(
            uvicorn.Config(app, access_log=False, log_level="warning")
        )
        thread = threading.Thread(
            target=server.run, kwargs={"sockets": [sock]}, daemon=True
        )
        thread.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.05)
            page.goto(f"http://127.0.0.1:{port}/#study")
            expect(page.locator("#source")).to_contain_text("locked")
            page.locator("#key").fill(token)
            page.locator("#unlock").click()
            expect(page.locator("#source")).to_contain_text("empty")
            values = list(simulated())[:2]
            files = [tmp / f"demo-{n}.json" for n in range(2)]
            for f, value in zip(files, values):
                f.write_text(json.dumps(value), encoding="utf-8")
            for msg in ["Sessions added", "Duplicate"]:
                page.locator("#files").set_input_files(files)
                page.locator("#approval").check()
                page.locator("#import").click()
                expect(page.locator("#notice")).to_contain_text(msg)
            expect(page.locator("#studyN")).to_contain_text("2 sessions")
            counts = download(page, "#counts", tmp / "counts.json")
            assert json.loads(counts)["sessions"] == 2 and "session_id" not in counts
            page.locator("#management summary").click()
            page.locator("#sid").fill(values[0]["session_id"])
            page.locator("#confirm").check()
            page.locator("#withdraw").click()
            expect(page.locator("#studyN")).to_have_text("1 session")
            page.locator("#lock").click()
            expect(page.locator("#results")).to_be_hidden()
            expect(page.locator("#estimate")).to_be_empty()
            expect(page.locator("#key")).to_have_value("")
        finally:
            server.should_exit = True
            thread.join(5)


if __name__ == "__main__":
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        exe = os.environ.get("PW_CHROMIUM")
        browser = pw.chromium.launch(
            **({"executable_path": exe} if exe else {"channel": "chrome"})
        )
        page = browser.new_page(accept_downloads=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        atlas(page, Path(tmp))
        local_console(page, Path(tmp))
        assert not errors, errors
        browser.close()
        print("Static, embedded and local Atlas tests passed.")
