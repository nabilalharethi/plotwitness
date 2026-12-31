"""Run against the built local files, including the sandbox used by the desktop app."""

import json
import os
from pathlib import Path
import struct
import tempfile
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright

SITE = Path(__file__).resolve().parents[1] / "site"
STUDIO = (SITE / "studio.html").as_uri()
INERT = "</script><script>window.injected=true</script>"


def save(page, button, tmp):
    with page.expect_download() as dl:
        button.click()
    target = tmp / dl.value.suggested_filename
    dl.value.save_as(target)
    return target


def files(page, selector, paths):
    with page.expect_file_chooser() as picker:
        page.locator(selector).click()
    picker.value.set_files(paths)


def exports(page, tmp):
    page.goto(STUDIO)
    expect(page.locator("#chartStatus")).to_contain_text("Arabic")
    for w in [390, 800, 1440]:
        page.set_viewport_size({"width": w, "height": 955})
        assert page.evaluate(
            "document.documentElement.scrollWidth <= window.innerWidth"
        ), w
    page.select_option("#demo", "pilot")
    expect(page.locator("#art")).to_contain_text("SIMULATED")
    page.click("#open")
    page.fill("#paste", "Name,Before,After\nA & B,8,2\nWest,-2,7\nWest,0,9")
    page.click("#read")
    page.click("#make")
    expect(page.locator("#loadError")).to_contain_text("Repeated")
    page.check("#mean")
    page.click("#make")
    expect(page.locator("[data-kind=change]")).to_have_attribute("aria-pressed", "true")
    page.select_option("#focus", label="Largest increase · West")
    expect(page.locator("#focus")).to_have_value("West")
    page.select_option("#focus", value="")
    page.locator("#numbers summary").click()
    page.click("#table [data-row='1']")
    expect(page.locator("#chartStatus")).to_contain_text(
        "West  ·  -1 → 8", use_inner_text=False
    )
    for k in ["panels", "matrix", "change", "rank"]:
        page.click(f"[data-kind={k}]")
        expect(page.locator("#art svg")).to_be_visible()
    page.click("[data-style=dusk]")
    page.fill("#title", INERT)
    page.fill("#note", "Fictional data for browser tests")
    project = save(page, page.locator("#project"), tmp)
    p = json.loads(project.read_bytes())
    assert p["style"] == "dusk" and p["focus"] == "West"
    page.select_option("#demo", "mT0-base")
    page.click("#open")
    files(page, "#choose", project)
    expect(page.locator("#title")).to_have_value(INERT)
    for kind in ["svg", "png", "interactive"]:
        page.click("#export")
        f = save(page, page.locator("#" + kind), tmp)
        if kind == "svg":
            root = ElementTree.fromstring(f.read_bytes())
            assert root.attrib["aria-label"] == INERT
            assert root.attrib["width"] == "1120"
        elif kind == "png":
            png = f.read_bytes()
            assert (
                png.startswith(b"\x89PNG")
                and struct.unpack(">I", png[16:20])[0] == 2240
            )
        else:
            page.goto(f.as_uri())
            expect(page.locator("main svg")).to_be_visible()
            assert page.title() == INERT and not page.evaluate("window.injected")
            page.click("button[value=matrix]")
            expect(page.locator("main")).to_contain_text("HEATMAP")
            page.select_option("nav select", "A & B")
            expect(page.locator("main")).to_contain_text("Change -6")


def study(page, tmp):
    page.goto(STUDIO + "#study")
    page.fill("#studyName", "Checking test statements")
    page.fill("#question", INERT)
    page.click("#publish")
    expect(page.locator("#messageTitle")).to_have_text("Save the design first")
    page.click("#message button")
    private = save(page, page.locator("#savePlan"), tmp)
    study = save(page, page.locator("#publish"), tmp)
    assert json.loads(private.read_bytes())["tasks"][0]["correct"]
    page.goto(study.as_uri())
    plan = json.loads(page.locator("#plan").text_content())
    assert all("correct" not in t for t in plan["tasks"])
    assert not page.evaluate("window.injected")

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    expect(button("Begin")).to_be_disabled()
    page.select_option("select", "1")
    page.check("input")
    button("Begin").click()
    expect(page.locator("#heading")).to_have_text(INERT)
    for i in range(8):
        advance = button("Finish" if i == 7 else "Next")
        expect(advance).to_be_disabled()
        button("Accept").click()
        button("High").click()
        advance.click()
    result = save(page, button("Save result"), tmp)
    response = json.loads(result.read_bytes())
    assert len(response["trials"]) == 8 and response["revision"] == plan["revision"]
    page.goto(STUDIO + "#study")
    files(page, "#analyse", [result])
    expect(page.locator("#messageBody")).to_contain_text("different design")
    page.click("#message button")
    files(page, "#openPlan", private)
    expect(page.locator("#question")).to_have_value(INERT)
    copy = tmp / "copy.json"
    copy.write_bytes(result.read_bytes())
    files(page, "#analyse", [result, copy])
    expect(page.locator("#messageBody")).to_contain_text("Duplicate")
    page.click("#message button")
    files(page, "#analyse", [result])
    expect(page.locator("#art")).to_contain_text("4 trials per condition")
    expect(page.locator("#art")).to_contain_text("Groups 1/0/0/0")
    page.click("#export")
    share = save(page, page.locator("#interactive"), tmp)
    s = share.read_text(encoding="utf-8")
    assert (
        response["id"] not in s and "window.injected" not in s and '"trials":' not in s
    )


    # A same-document link should retain the current results.
    page.evaluate("location.hash = 'patterns'")
    expect(page.locator("#explorer")).to_be_visible()
    expect(page.locator("#patternInfo")).to_contain_text("4 trials per condition")
    expect(page.locator("[data-topic=profile]")).to_be_disabled()
    page.evaluate("location.hash = 'study'")
    expect(page.locator("#explorer")).to_be_hidden()
    expect(page.locator("#question")).to_have_value(INERT)


def explore(page, tmp):
    # A fresh visit should show the language example.
    page.goto("about:blank")
    page.goto(STUDIO + "#patterns")
    modal = page.locator("#explorer")
    expect(modal).to_be_visible()
    expect(page.locator("#patternCaption")).to_contain_text("Swedish scored 0.5524")
    expect(page.locator("#sensitivity")).to_contain_text("fell to rank 9")
    for w in [390, 800, 1440]:
        page.set_viewport_size({"width": w, "height": 940})
        assert modal.evaluate("(el) => el.scrollWidth <= el.clientWidth")
        assert page.locator("#patternBody").evaluate("(el) => el.scrollWidth <= el.clientWidth")
    page.click("#auditScores summary")
    expect(page.locator("#refits span")).to_have_count(4)
    expect(page.locator("#allScores tbody tr")).to_have_count(16)
    page.click("#allScores [data-inspect='0']")
    expect(page.locator("#selectedName")).to_have_text("English")
    page.click("[data-topic=rank]")
    expect(page.locator("#patternTitle")).to_have_text("Up 13 places")
    page.keyboard.press("Escape")
    expect(modal).to_be_hidden()
    expect(page.locator("#privacy")).to_have_text("Local only")
    original_note = page.input_value("#note")
    page.click("#findPatterns")
    page.click("[data-topic=inside]")
    expect(page.locator("#patternPosition")).to_contain_text("2 tied")
    page.check("#useText")
    page.click("#applyView")
    expect(page.locator("#art")).to_contain_text("French reached 11")
    expect(page.locator("#focus")).to_have_value("French")
    expect(page.locator("[data-kind=panels]")).to_have_attribute("aria-pressed","true")
    page.click("#undoPattern")
    expect(page.locator("#note")).to_have_value(original_note)
    expect(page.locator("#focus")).to_have_value("Arabic")
    expect(page.locator("#privacy")).to_have_text("Local only")
    page.click("#findPatterns")
    page.click("#applyView")
    expect(page.locator("#focus")).to_have_value("Swedish")
    expect(page.locator("#note")).to_have_value(original_note)
    page.click("#export")
    shared = save(page, page.locator("#interactive"), tmp)
    page.click("#undoPattern")
    page.goto(shared.as_uri())
    page.click("#findPatterns")
    expect(page.locator("#patternCaption")).to_contain_text("Swedish scored 0.5524")
    page.click("[data-topic=inside]")
    page.check("#useText")
    page.click("#applyView")
    expect(page.locator("main")).to_contain_text("French reached 11")
    page.click("#resetShare")
    expect(page.locator("main")).to_contain_text("HEATMAP")
    expect(page.locator("main")).not_to_contain_text("French reached 11")

    page.goto(STUDIO)
    page.click("#open")
    page.fill("#paste", "Row,A,B,C,D\n" + INERT + ",4,8,12,4\nLake,2,3,4,5")
    page.click("#read")
    page.click("#make")
    page.click("#findPatterns")
    expect(page.locator("[data-topic=profile]")).to_be_disabled()
    expect(page.locator("#patternTitle")).to_have_text("Peak above both endpoints")
    expect(page.locator("#patternCaption")).to_contain_text(INERT)
    expect(page.locator("#explorer script")).to_have_count(0)
    page.click("#explorer [data-cancel]")
    page.click("#open")
    page.fill("#paste", "Row,A,B\nEast,0,0\nWest,0,0")
    page.click("#read")
    page.click("#make")
    page.click("#findPatterns")
    expect(page.locator("#noFinding")).to_be_visible()
    page.click("#applyView")
    expect(page.locator("[data-kind=matrix]")).to_have_attribute("aria-pressed", "true")
    page.click("#undoPattern")



def ask_data(page, tmp):
    page.goto("about:blank")
    page.goto(STUDIO + "#ask")
    dialog = page.locator("#questions")
    expect(dialog).to_be_visible()
    expect(page.locator("#localBar")).to_be_hidden()
    page.click("#localHelp")
    expect(page.locator("#localIntro")).to_contain_text("Python and Ollama")
    page.click("#localHelp")

    def ask(question):
        page.fill("#askText", question)
        page.press("#askText", "Enter")

    expect(page.locator("#askHeadline")).to_have_text("Swedish and Arabic tie · +6")
    expect(page.locator("#askAlternatives button")).to_have_count(5)
    expect(page.locator("#askCheck")).to_contain_text("0 of 5")
    for w in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({"width": w, "height": 920})
        for locator in [dialog, page.locator("#askScroll"), page.locator("#askChart")]:
            assert locator.evaluate("(el) => el.scrollWidth <= el.clientWidth"), w
    page.locator("#askAlternatives button").first.click()
    expect(page.locator("#askHeadline")).to_have_text("French · +8")
    expect(page.locator("#askContrast")).to_contain_text("Swedish and Arabic")
    ask("Does this prove statistical significance?")
    expect(page.locator("#askError")).to_contain_text("cannot establish")
    expect(page.locator("#askHeadline")).to_have_text("French · +8")
    ask("Why?")
    expect(page.locator("#askExact")).to_be_visible()
    expect(page.locator("#askExact tbody tr")).to_have_count(16)
    page.locator("#askHistory button").last.click()
    ask("Compare them")
    expect(page.locator("#askHeadline")).to_have_text("Swedish vs Arabic")
    expect(page.locator("#askCheck")).to_contain_text("1 of 3")
    ask("Which row is most unusual?")
    ask("Without Layout 1?")
    expect(page.locator("#askContrast")).to_contain_text("Swedish now #9")
    exported = save(page, page.locator("#askSVG"), tmp)
    assert ElementTree.fromstring(exported.read_bytes()).tag.endswith("svg")
    assert "Arabic · 0.5895" in exported.read_text(encoding="utf-8")
    page.click("#askApply")
    expect(page.locator("[data-kind=matrix]")).to_have_attribute("aria-pressed", "true")
    page.click("#undoPattern")
    expect(page.locator("#privacy")).to_have_text("Local only")
    expect(page.locator("[data-kind=rank]")).to_have_attribute("aria-pressed", "true")
    page.click("#askData")
    expect(page.locator("#askHeadline")).to_have_text("Arabic · 0.5895")
    page.click("#clearQuestions")
    expect(page.locator("#askHistory button")).to_have_count(1)
    page.keyboard.press("Escape")
    page.click("#open")
    page.fill("#paste", "Name,Before,After\nNorth,6,9\nSouth,4,8\n" + INERT + ",2,2")
    page.click("#read")
    page.click("#make")
    page.click("#askData")
    expect(page.locator("#askHeadline")).to_have_text("South · +4")
    expect(page.locator("#askHistory button")).to_have_count(1)
    page.click("#askHelp")
    page.locator("#askRows button").last.click()
    page.press("#askText", "Enter")
    expect(page.locator("#askHeadline")).to_contain_text(INERT)
    expect(dialog.locator("script")).to_have_count(0)
    assert not page.evaluate("window.injected")
    ask("Please compare North and South")
    expect(page.locator("#askDetail")).to_contain_text("above South on 2 of 2")
    page.click("#askClose")
    page.click("#export")
    portable = save(page, page.locator("#interactive"), tmp)
    assert "Please compare North and South" not in portable.read_text(encoding="utf-8")
    page.goto(portable.as_uri())
    page.click("#askData")
    expect(page.locator("#askHistory button")).to_have_count(1)
    ask("Who lost the most?")
    expect(page.locator("#askHeadline")).to_have_text("No row decreases")
    page.click("#askApply")
    page.click("#resetShare")
    assert not page.evaluate("window.injected")



def sandbox(page, tmp):
    page.goto((SITE / "index.html").as_uri())
    page.click("#studio")
    frame = page.frame_locator("#runViewer iframe")
    frame.locator("#askData").click()
    expect(frame.locator("#askCheck")).to_contain_text("0 of 5")
    frame.locator("#askText").fill("Compare Arabic and Swedish")
    frame.locator("#askText").press("Enter")
    expect(frame.locator("#askHeadline")).to_have_text("Arabic vs Swedish")
    frame.locator("#askText").fill("What about Layout 3?")
    frame.locator("#askSubmit").click()
    expect(frame.locator("#askHeadline")).to_have_text("Arabic 16 · Swedish 18")
    frame.locator("#askClose").click()
    frame.locator("#findPatterns").click()
    expect(frame.locator("#patternCaption")).to_contain_text("Swedish scored")
    frame.locator("#explorer [data-cancel]").click()
    frame.locator("#expTab").click()
    frame.locator("#preview").click()
    expect(frame.locator("#practice").locator("#heading")).to_have_text(
        "Checking the evidence"
    )
    preview = frame.locator("#practice")
    expect(preview.locator("#body")).to_contain_text("Practice only")
    preview.locator("input").check()
    preview.get_by_role("button", name="Begin").click()
    for i in range(8):
        for name in ["Accept", "High", "Next" if i < 7 else "Finish"]:
            preview.get_by_role("button", name=name, exact=True).click()
    expect(preview.locator("#body")).to_contain_text("discarded")
    expect(preview.get_by_role("button", name="Save result")).to_have_count(0)
    frame.locator("#runner [data-cancel]").click()
    expect(frame.locator("#runner")).to_be_hidden()
    assert frame.locator("#studyName").evaluate("() => !!crypto.subtle"), (
        "Missing Web Crypto inside the workspace"
    )
    saved = save(page, frame.locator("#savePlan"), tmp)
    assert json.loads(saved.read_bytes())["format"] == "plotwitness/design-1"
    assert save(page, frame.locator("#publish"), tmp).suffix == ".html"
    frame.locator("#studyName").fill("Unsaved work")
    frame.locator("#close").click()
    expect(frame.locator("#confirm")).to_be_visible()
    frame.locator("#discard").click()
    expect(page.locator("#runViewer")).to_have_count(0)


if __name__ == "__main__":
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
        exe = os.environ.get("PW_CHROMIUM")
        browser = pw.chromium.launch(
            **({"executable_path": exe} if exe else {"channel": "chrome"})
        )
        page = browser.new_page(accept_downloads=True)
        page.set_default_timeout(7000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "request",
            lambda req: (
                errors.append(req.url)
                if req.url.startswith(("http:", "https:"))
                else None
            ),
        )
        exports(page, Path(tmp))
        study(page, Path(tmp))
        explore(page, Path(tmp))
        ask_data(page, Path(tmp))
        sandbox(page, Path(tmp))
        assert not errors, errors
        from ollama_browser import local_browser

        local_browser(browser, Path(tmp))
        browser.close()
        print(
            "Ask the data, Pattern explorer, Studio imports, figure exports, participant workflow and sandbox passed."
        )
