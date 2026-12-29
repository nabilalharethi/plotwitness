"""Optional local researcher console. Never start a server from the public app."""

import argparse
import json
import os
import secrets
from pathlib import Path
from uuid import UUID

import uvicorn
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import HTMLResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware
from store import Duplicate, Store

MAX_BYTES = 512 * 1024
ROOT = Path(__file__).resolve().parents[2]


def unique_keys(pairs):
    d = dict(pairs)
    if len(d) != len(pairs):
        raise ValueError("Duplicate JSON field")
    return d


def create_app(database, token, site=None):
    if len(token) < 32 or not token.isascii():
        raise ValueError("Use a fresh random access key")
    store = Store(database)
    site = site or ROOT / "site" / "atlas.html"
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost"])

    @app.middleware("http")
    async def private(request, call_next):
        response = await call_next(request)
        response.headers.update(
            {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "frame-ancestors 'none'",
                "Referrer-Policy": "no-referrer",
            }
        )
        return response

    def authorized(request: Request):
        header = request.headers.get("authorization", "")
        if not header.isascii() or not secrets.compare_digest(
            header, "Bearer " + token
        ):
            raise HTTPException(401, "Enter the key from the local terminal.")

    auth = [Depends(authorized)]

    @app.get("/", response_class=HTMLResponse)
    def home():
        # Only this loopback page has an import panel and same-origin connections.
        return (
            site.read_text(encoding="utf-8")
            .replace("connect-src 'none'", "connect-src 'self'")
            .replace('data-server="off"', 'data-server="on"')
        )

    async def body(request):
        if (
            request.headers.get("content-type", "").split(";")[0].strip()
            != "application/json"
        ):
            raise HTTPException(415, "Expected JSON.")
        raw = bytearray()
        async for part in request.stream():
            if len(raw) + len(part) > MAX_BYTES:
                raise HTTPException(
                    413, "Batch too large. Import at most 512 KiB at a time."
                )
            raw.extend(part)
        try:
            return json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys)
        except (ValueError, RecursionError):
            raise HTTPException(422, "Invalid JSON or repeated field.") from None

    @app.get("/api/summary", dependencies=auth)
    def summary():
        return dict(store.summary(), source="local")

    @app.post("/api/sessions", status_code=201, dependencies=auth)
    async def add(request: Request):
        payload = await body(request)
        if (
            type(payload) is not dict
            or set(payload) != {"authorized", "sessions"}
            or payload["authorized"] is not True
            or type(payload["sessions"]) is not list
            or not 1 <= len(payload["sessions"]) <= 100
        ):
            raise HTTPException(
                422, "Confirm permission and select 1 to 100 completed sessions."
            )
        records = payload["sessions"]
        try:
            await run_in_threadpool(store.add, records)
        except Duplicate:
            raise HTTPException(
                409, "Duplicate session ID. No sessions were added."
            ) from None
        except (ValueError, TypeError, KeyError):
            raise HTTPException(
                422, "Invalid trial-2 session. No sessions were added."
            ) from None
        return {"added": len(records)}

    @app.post("/api/withdraw", dependencies=auth)
    async def withdraw(request: Request):
        value = await body(request)
        if (
            type(value) is not dict
            or set(value) != {"session_id", "confirm"}
            or value["confirm"] is not True
            or type(value["session_id"]) is not str
        ):
            raise HTTPException(422, "Confirm withdrawal of one session.")
        sid = value["session_id"]
        try:
            if str(UUID(sid)) != sid or UUID(sid).version != 4:
                raise ValueError
        except ValueError:
            raise HTTPException(422, "Expected a session UUID.") from None
        if not await run_in_threadpool(store.remove, sid):
            raise HTTPException(404, "Session not found.")
        return {"removed": 1}

    return app


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--db", help="Path to a local SQLite database")
    args = parser.parse_args()
    if not (ROOT / "site/atlas.html").is_file():
        parser.error("Run npm run build from PlotWitness first.")
    if os.name == "posix":
        os.umask(0o077)
    database = args.db or os.getenv("PLOTWITNESS_DATABASE_URL")
    if not database:
        folder = Path.home() / ".plotwitness"
        folder.mkdir(exist_ok=True, mode=0o700)
        database = str(folder / "study.sqlite3")
    key = secrets.token_urlsafe(32)
    console = create_app(database, key)
    print(
        f"Research console   http://127.0.0.1:{args.port}/#study\nAccess key   {key}",
        flush=True,
    )
    uvicorn.run(console, host="127.0.0.1", port=args.port, access_log=False)
