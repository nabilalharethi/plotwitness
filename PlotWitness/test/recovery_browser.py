"""Real browser exercise with only synthetic answers. Run after npm run build."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def button(view, text):
    return view.get_by_role("button", name=text, exact=True)


def open_view(page):
    page.locator("#facts").click()
    frame = page.frame_locator("#runViewer iframe")
    expect(frame.locator("#selectedId")).to_have_text("English · H02")
    return frame


def close_view(page, frame):
    frame.locator("#close").click()
    expect(page.locator("#runViewer")).to_have_count(0)


def task(frame, last=False):
    for text in ("Accept", "High", "Finish" if last else "Next task"):
        button(frame, text).click()


def study_session(page, frame):
    frame.locator("#study").click()
    frame.locator("#group").select_option("0")
    frame.locator("#remember").check()
    frame.locator("#consent").check()
    button(frame, "Start session").click()
    task(frame)
    expect(frame.locator("#studyStatus")).to_contain_text("1 of 8")
    close_view(page, frame)
    frame = open_view(page)
    frame.locator("#study").click()
    button(frame, "Resume session").click()
    expect(frame.locator("#trial")).to_contain_text("Task 2 of 8")
    for n in range(2, 9):
        task(frame, n == 8)
    expect(frame.locator("#studyStatus")).to_contain_text("8 of 8")
    with tempfile.TemporaryDirectory() as tmp:
        paths = []
        for i in range(2):
            with page.expect_download() as download:
                button(frame, "Export session").click()
            path = Path(tmp) / f"export-{i}.json"
            download.value.save_as(path)
            paths.append(path)
        exports = [json.loads(p.read_bytes()) for p in paths]
        assert exports[0] == exports[1] and exports[0]["trials"][1]["interrupted"]
        importer = [sys.executable, str(ROOT / "research/reviewer.py")]
        result = json.loads(subprocess.check_output([*importer, paths[0]]))
        assert result["sessions"] == 1
        duplicate = subprocess.run([*importer, *paths], capture_output=True, text=True)
        assert duplicate.returncode and "Duplicate session" in duplicate.stderr
    button(frame, "Delete study draft").click()
    expect(frame.locator("#studyStatus")).to_contain_text("deleted")
    button(frame, "New session").click()
    frame.locator("#consent").check()
    button(frame, "Start session").click()
    page.keyboard.press("Escape")
    expect(frame.locator("#closeWarning")).to_be_visible()
    button(frame, "Keep working").click()
    button(frame, "End and discard").click()
    close_view(page, frame)


def browser_tests(browser):
    context = browser.new_context(accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto((ROOT / "site/index.html").as_uri())
    f = open_view(page)
    expect(f.locator(".checks .ok")).to_have_text("Answer matches")
    expect(f.locator(".checks .wrong")).to_have_text("Citation mismatch")
    f.locator("#listMode").click()
    expect(f.locator("#matrix .selected .pair")).to_have_text("H02")
    f.locator("#matrix .selected .pair").press("ArrowRight")
    expect(f.locator("#selectedId")).to_have_text("English · H03")
    f.locator("#matrix .selected .pair").press("ArrowLeft")
    button(f, "Follow up").click()
    expect(f.locator("#matrix .selected .decisionState")).to_have_text("Follow up")
    f.locator("#gridMode").click()
    expect(f.locator("#selectedId")).to_have_text("English · H02")
    expect(f.locator("#reviewStatus")).to_contain_text("Decisions saved")
    close_view(page, f)
    f = open_view(page)
    button(f, "Resume review").click()
    expect(f.locator("#metrics")).to_contain_text("1 marked for follow-up")
    button(f, "Delete draft").click()
    button(f, "Delete saved copy").click()
    expect(f.locator("#reviewStatus")).to_contain_text("Draft deleted")
    f.locator("#close").click()
    expect(f.locator("#closeWarning")).to_be_visible()
    button(f, "Close without saving").click()
    expect(page.locator("#runViewer")).to_have_count(0)
    study_session(page, open_view(page))
    page.goto((ROOT / "site/evidence.html").as_uri())
    for width in (390, 1024, 1440):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        cited = page.locator(".source.bad strong").bounding_box()
        expected = page.locator(".source.good strong").bounding_box()
        assert cited["x"] == expected["x"] and cited["y"] < expected["y"]
    button(page, "Confirm").click()
    expect(page.locator("#reviewStatus")).to_contain_text("Decisions saved")
    page.reload()
    button(page, "Resume review").click()
    expect(button(page, "Confirm")).to_have_attribute("aria-pressed", "true")
    page.reload()
    button(page, "Discard draft").click()
    expect(page.locator("#reviewStatus")).to_contain_text("discarded")
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        exe = os.environ.get("PW_CHROMIUM")
        browser = pw.chromium.launch(**({"executable_path": exe} if exe else {"channel": "chrome"}))
        browser_tests(browser)
        browser.close()
        print("Review and study recovery, deletion, close guards and duplicate detection passed")
