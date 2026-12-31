"""Exercise the local Studio server in Chromium with an isolated Ollama test double."""

import http.client
import json
import sys
import threading
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

from playwright.sync_api import expect

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "research" / "local"))
import plotwitness_local as local

STUDIO = ROOT / "site" / "studio.html"
MODEL = "fixture:1b"
PLAN = {"op": "gain", "columns": ["Layout 2", "Layout 4"], "rows": []}


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, obj):
        body = json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        assert self.path == "/api/tags"
        self.server.calls.append(self.path)
        entry = {"name": MODEL, "digest": "fixture", "size": 20}
        self.send(
            {
                "models": [
                    entry,
                    {**entry, "name": "other:cloud"},
                    {**entry, "name": "alias", "remote_model": "remote"},
                ]
            }
        )

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert data["model"] == MODEL
        self.server.calls.append(self.path)
        if self.path == "/api/show":
            return self.send(
                {
                    "details": {"format": "gguf"},
                    "remote_host": self.server.remote,
                    "model_info": {"general.parameter_count": 1000},
                    "capabilities": ["completion"],
                }
            )
        assert self.path == "/api/chat"
        self.server.chats.append(data)
        self.server.ready.wait(timeout=6)
        self.send({"done": True, "message": {"content": self.server.content}})


@contextmanager
def running(server):
    with server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield server
        finally:
            server.shutdown()
            thread.join()


def boundaries(server, fixture):
    origin = "http://" + server.host

    def post(path, body, **headers):
        conn = http.client.HTTPConnection(*server.server_address, timeout=5)
        try:
            conn.request(
                "POST",
                path,
                body,
                {
                    "Origin": origin,
                    "Content-Type": "application/json",
                    "X-PlotWitness": server.token,
                    **headers,
                },
            )
            response = conn.getresponse()
            assert response.getheader("Access-Control-Allow-Origin") is None
            return response.status
        finally:
            conn.close()

    for headers in [
        {"Origin": "https://example.org"},
        {"Host": "other.local"},
        {"X-PlotWitness": "invalid"},
        {"Content-Type": "text/plain"},
    ]:
        assert post("/models", "{}", **headers) == 403
    assert post("/anything", "{}") == 403
    assert post("/plan", "x" * 32769) == 413
    assert post("/plan", '{"op":"a","op":"b"}') == 400
    assert post("/plan", '{"question":"hello","values":[1,2]}') == 422
    assert fixture.calls == []


def local_browser(browser, tmp):
    with (
        running(ThreadingHTTPServer((local.HOST, 0), Fixture)) as fixture,
        patch.object(local, "OLLAMA_PORT", fixture.server_port),
        running(local.serve(STUDIO)) as server,
    ):
        fixture.calls, fixture.chats, fixture.remote = [], [], None
        fixture.content = json.dumps(PLAN)
        fixture.ready = threading.Event()
        fixture.ready.set()
        boundaries(server, fixture)
        page = browser.new_page(accept_downloads=True)
        page.set_default_timeout(7000)
        origin = "http://" + server.host
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "request",
            lambda r: (
                errors.append(r.url)
                if not r.url.startswith((origin + "/", "blob:", "data:"))
                else None
            ),
        )
        page.goto(origin + "/#ask")
        expect(page.locator("#localMode")).to_have_value("")
        assert fixture.calls == []
        page.click("#localConnect")
        expect(page.locator("#localMode")).to_have_value(MODEL)
        expect(page.locator("#localMode option")).to_have_count(2)
        assert fixture.calls == ["/api/tags"]

        def query(q):
            page.fill("#askText", q)
            page.press("#askText", "Enter")

        review = page.locator("#localReview")
        headline = page.locator("#askHeadline")
        query("What if we start at Layout 2?")
        expect(review).to_be_visible()
        expect(headline).to_have_text("Swedish and Arabic tie · +6")
        assert fixture.calls[-3:] == ["/api/tags", "/api/show", "/api/chat"]
        chat = fixture.chats[-1]
        assert (
            chat["stream"] is False and chat["format"]["additionalProperties"] is False
        )
        assert len(chat["messages"]) == 2
        prompt = json.loads(chat["messages"][1]["content"])
        assert set(prompt) == {"columns", "rows", "question", "previous_operation"}
        assert prompt["previous_operation"] == "gain"
        assert prompt["columns"] == ["Layout 1", "Layout 2", "Layout 3", "Layout 4"]
        assert len(prompt["rows"]) == 16 and all(
            isinstance(s, str) for s in prompt["rows"]
        )
        for width in [320, 390, 768, 1440]:
            page.set_viewport_size({"width": width, "height": 920})
            assert page.locator("#askScroll").evaluate(
                "el=>el.scrollWidth <= el.clientWidth"
            )
        page.click("#localRun")
        expect(headline).to_have_text("French · +8")
        expect(page.locator("#askOrigin")).to_contain_text("Confirmed · " + MODEL)
        query("Who gained the most?")
        expect(page.locator("#localHint")).to_contain_text("different plan")
        page.locator("#localArgs select").first.select_option("Layout 4")
        page.click("#localRun")
        expect(page.locator("#askError")).to_contain_text("distinct")
        expect(headline).to_have_text("French · +8")
        page.locator("#localArgs select").first.select_option("Layout 1")
        page.click("#localRun")
        expect(page.locator("#askOrigin")).to_contain_text("Edited · " + MODEL)
        expect(headline).to_have_text("Swedish and Arabic tie · +6")
        expect(page.locator("#askPlan")).to_contain_text("Layout 2 → Layout 4 / Used")
        page.locator("#askHistory button").nth(1).click()
        expect(headline).to_have_text("French · +8")
        for invalid in [
            {**PLAN, "answer": "made up"},
            {**PLAN, "op": "constructor"},
            {**PLAN, "columns": ["Unknown", "Layout 1"]},
            {**PLAN, "rows": ["English"]},
        ]:
            fixture.content = json.dumps(invalid)
            query("Show the median")
            expect(page.locator("#askError")).to_contain_text("did not match")
            expect(review).to_be_hidden()
            expect(headline).to_have_text("French · +8")
        page.click("#localUseRules")
        expect(page.locator("#localOp")).to_have_value("median")
        page.click("#localRun")
        expect(page.locator("#askOrigin")).to_contain_text("English rules")
        fixture.remote = "https://example.org"
        count = len(fixture.chats)
        query("Show the median")
        expect(page.locator("#askError")).to_contain_text("installed on this computer")
        assert len(fixture.chats) == count
        fixture.remote = None
        fixture.content = json.dumps(PLAN)
        fixture.ready.clear()
        query("Another comparison")
        expect(page.locator("#localCancel")).to_be_visible()
        page.click("#localCancel")
        fixture.ready.set()
        expect(review).to_be_hidden()
        page.select_option("#localMode", "")
        query("Who gained the most?")
        expect(headline).to_have_text("Swedish and Arabic tie · +6")
        page.click("#askClose")
        page.click("#export")
        with page.expect_download() as downloaded:
            page.click("#interactive")
        path = tmp / "from-local.html"
        downloaded.value.save_as(path)
        exported = path.read_text(encoding="utf-8")
        assert MODEL not in exported and server.token not in exported
        assert "connect-src 'none'" in exported and "connect-src 'self'" not in exported
        assert "What if we start at Layout 2?" not in exported
        page.close()
        assert not errors, errors
        print("Local launcher, plan review, privacy, cancellation and exports passed.")
