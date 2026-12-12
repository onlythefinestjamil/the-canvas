"""
The Canvas — Enhanced Web UI Backend
FastAPI + WebSocket + Multi-Model Router + Cloud GPU

Endpoints:
  GET  /                  — Web UI (fallback HTML)
  GET  /api/status        — Router + engine status
  GET  /api/models        — List available models by capability
  GET  /api/credits       — Generation history + costs
  POST /api/generate      — REST generation (alternative to WebSocket)
  WS   /ws                — Real-time generation with progress
"""
import asyncio
import json
import os
import threading
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from pydantic import BaseModel
from rich.console import Console
from the_canvas.auth_token import TICKET_TTL_S, expected_token, mint_ticket, token_ok
from the_canvas.content_policy import prompt_refusal
from the_canvas.credit_tracker import public_credit_entry
from the_canvas.http_guard import (
    MAX_BODY_BYTES,
    body_size_error,
    client_code,
    generation_error,
    log_event,
    public_error,
)
from the_canvas.job_limits import JobSlots, max_concurrent, max_duration_s, max_edge, parse_resolution, size_error
from the_canvas.jobs import JobCancelled, JobRunner, JobTimedOut, job_timeout_s
from the_canvas.messages import progress_envelope
from the_canvas.mock_render import mock_enabled
from the_canvas.pipeline import ContentRefused
from the_canvas.rate_limit import SlidingWindow, rate_subject

console = Console()
app = FastAPI(title="The Canvas", version="0.1.0")


def cors_origins() -> list[str]:
    raw = os.environ.get(
        "CANVAS_CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173",
    )
    return [part.strip() for part in raw.split(",") if part.strip()]


# Explicit origins only. Wildcard + credentials is rejected by browsers and is unsafe.
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _limit_per_minute() -> int:
    raw = os.environ.get("CANVAS_RATE_LIMIT_PER_MINUTE", "8").strip()
    try:
        value = int(raw)
    except ValueError:
        value = 8
    return value if value > 0 else 8


# Generation and session minting share a process-local window.
generation_limiter = SlidingWindow(_limit_per_minute(), 60.0)
job_slots = JobSlots(max_concurrent())
session_limiter = SlidingWindow(max(_limit_per_minute() * 4, 20), 60.0)


def require_token(authorization: str | None) -> None:
    if token_ok(authorization):
        return
    if not expected_token():
        raise HTTPException(status_code=401, detail="CANVAS_API_TOKEN is not set. Generation is refused.")
    raise HTTPException(status_code=401, detail="Missing or invalid bearer token.")


def _peer(request: Request) -> str:
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def run_create(pipeline, description, quality, voice, voiceover, captions, cancel: threading.Event) -> str:
    runner = JobRunner(job_timeout_s(), retries=1)
    return runner.run(
        lambda flag: pipeline.create(
            description=description,
            quality=quality,
            voice=voice,
            include_voiceover=voiceover,
            caption_style=captions,
            cancel=flag,
        ),
        cancel,
    )


def plan_limit(description: str) -> str | None:
    from the_canvas.prompt_parser import parse_prompt

    plan = parse_prompt(description)
    width, height = parse_resolution(plan.resolution)
    return size_error(
        plan.total_duration_s,
        width,
        height,
        duration_cap=max_duration_s(),
        edge_cap=max_edge(),
    )


def socket_error(code: str) -> dict:
    """Socket failure for browsers. The message field stays empty; logs keep the detail."""
    return progress_envelope("error", "", client_code(code))


def _too_many(kind: str) -> HTTPException:
    return HTTPException(status_code=429, detail=f"Too many {kind} requests. Wait a minute and try again.")

# ─── Globals ───
pipeline = None
router = None
connected_websockets: list[WebSocket] = []


def get_pipeline():
    global pipeline
    if pipeline is None:
        from the_canvas.pipeline import CanvasPipeline
        pipeline = CanvasPipeline("config.yaml")
    return pipeline


def get_router():
    global router
    if router is None:
        from the_canvas.config import CanvasConfig
        from the_canvas.model_router import ModelRouter
        cfg = CanvasConfig.load("config.yaml")
        router = ModelRouter(cfg)
    return router


# ─── Request Models ───
class GenerateRequest(BaseModel):
    description: str
    quality: str = "high"
    voice: str = "af_heart"
    voiceover: bool = True
    captions: str | None = None


# ─── Routes ───
@app.middleware("http")
async def limit_request_body(request: Request, call_next):
    problem = body_size_error(request.headers.get("content-length"))
    if problem:
        return JSONResponse(client_code("request_too_large"), status_code=413)
    if request.method in {"POST", "PUT", "PATCH"}:
        body = await request.body()
        if body_size_error(None, len(body)):
            return JSONResponse(client_code("request_too_large"), status_code=413)
    return await call_next(request)


@app.get("/api/health")
async def health():
    """Liveness check. No secrets and no prompt data."""
    return JSONResponse({"ok": True, "mock": mock_enabled()})


@app.get("/")
async def index():
    html = Path(__file__).parent / "web" / "index.html"
    if html.exists():
        return HTMLResponse(html.read_text())
    return HTMLResponse("<h1>The Canvas — API running. Frontend at :3000</h1>")


@app.post("/api/session")
async def create_session(request: Request):
    """Short-lived ticket for the fallback page. This is not CANVAS_API_TOKEN."""
    if not expected_token():
        raise HTTPException(status_code=401, detail="CANVAS_API_TOKEN is not set. Generation is refused.")
    subject = rate_subject(_peer(request), request.headers.get("x-canvas-client"))
    if not session_limiter.allow(f"session:{subject}"):
        raise _too_many("session")
    return JSONResponse({"ticket": mint_ticket(), "expires_in": TICKET_TTL_S})


@app.get("/api/status")
async def status(authorization: str | None = Header(default=None)):
    require_token(authorization)
    r = get_router()
    return JSONResponse(r.status())


@app.get("/api/models")
async def list_models(capability: str | None = None, authorization: str | None = Header(default=None)):
    require_token(authorization)
    r = get_router()
    return JSONResponse(r.list_available_models(capability))


@app.get("/api/credits")
async def credits(authorization: str | None = Header(default=None)):
    require_token(authorization)
    try:
        p = get_pipeline()
        return JSONResponse({
            "summary": p.credits.summary(),
            "total_cost": p.credits.total_cost(),
            "total_local": p.credits.total_local(),
            "total_api": p.credits.total_api(),
            "entries": [public_credit_entry(e) for e in p.credits.entries[-50:]],
        })
    except Exception:
        log_event("credits", status="error")
        return JSONResponse(client_code("unavailable"), status_code=500)


@app.post("/api/generate")
async def generate_rest(
    req: GenerateRequest,
    request: Request,
    authorization: str | None = Header(default=None),
):
    """REST API generation (no WebSocket — for programmatic use)."""
    require_token(authorization)
    subject = rate_subject(_peer(request), request.headers.get("x-canvas-client"))
    if not generation_limiter.allow(f"gen:{subject}"):
        raise _too_many("generation")
    problem = generation_error(req.description, req.quality, req.voice, req.captions)
    if problem:
        return JSONResponse(client_code(problem), status_code=400)
    if prompt_refusal(req.description):
        log_event("generate", status="refused", code="content_refused", transport="http")
        return JSONResponse(client_code("content_refused"), status_code=400)
    limited = plan_limit(req.description)
    if limited:
        return JSONResponse(client_code(limited), status_code=400)
    if not job_slots.try_start(subject):
        return JSONResponse(client_code("too_many_jobs"), status_code=429)
    try:
        try:
            p = get_pipeline()
            output = run_create(
                p,
                req.description,
                req.quality,
                req.voice,
                req.voiceover,
                req.captions,
                threading.Event(),
            )
            log_event("generate", status="done", transport="http")
            return JSONResponse({"status": "done", "output_path": output})
        except ContentRefused:
            log_event("generate", status="refused", code="content_refused", transport="http")
            return JSONResponse(client_code("content_refused"), status_code=400)
        except JobTimedOut:
            log_event("generate", status="error", code="timed_out", transport="http")
            return JSONResponse(client_code("timed_out"), status_code=504)
        except JobCancelled:
            log_event("generate", status="error", code="cancelled", transport="http")
            return JSONResponse(client_code("cancelled"), status_code=499)
        except Exception as e:
            log_event(
                "generate",
                status="error",
                transport="http",
                error_type=type(e).__name__,
                detail=public_error(e),
            )
            return JSONResponse(client_code("generation_failed"), status_code=500)
    finally:
        job_slots.finish(subject)


@app.get("/api/output/{filename}")
async def get_output(
    filename: str,
    authorization: str | None = Header(default=None),
    token: str | None = None,
):
    """Serve generated output files. Query token is for the local fallback page's video tag."""
    require_token(authorization or (f"Bearer {token}" if token else None))
    if "/" in filename or "\\" in filename or filename in {".", ".."} or ".." in filename:
        return JSONResponse(client_code("not_found"), status_code=404)
    output_dir = Path(get_pipeline().config.output_dir).resolve()
    if not output_dir.is_dir():
        return JSONResponse(client_code("not_found"), status_code=404)
    # Open a directory entry, not a path built from the request.
    for entry in output_dir.iterdir():
        if entry.name == filename and entry.is_file() and entry.resolve().parent == output_dir:
            return FileResponse(entry)
    return JSONResponse(client_code("not_found"), status_code=404)


# ─── WebSocket ───
@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    connected_websockets.append(ws)
    try:
        while True:
            data = await ws.receive_text()
            if len(data) > MAX_BODY_BYTES:
                await ws.send_json(socket_error("request_too_large"))
                continue
            try:
                msg = json.loads(data)
            except json.JSONDecodeError:
                await ws.send_json(socket_error("invalid_json"))
                continue

            if msg.get("type") == "generate":
                if not token_ok(msg.get("token")):
                    await ws.send_json(socket_error("unauthorized"))
                    continue
                peer = ws.client.host if ws.client else None
                claimed = msg.get("client_key")
                subject = rate_subject(peer, claimed if isinstance(claimed, str) else None)
                if not generation_limiter.allow(f"gen:{subject}"):
                    await ws.send_json(socket_error("rate_limited"))
                    continue
                problem = generation_error(
                    msg.get("description", ""),
                    msg.get("quality", "high"),
                    msg.get("voice", "af_heart"),
                    msg.get("captions"),
                )
                if problem:
                    await ws.send_json(socket_error(problem))
                    continue
                if prompt_refusal(msg.get("description", "")):
                    log_event("generate", status="refused", code="content_refused", transport="websocket")
                    await ws.send_json(socket_error("content_refused"))
                    continue
                description = msg.get("description", "")
                if not isinstance(description, str):
                    description = ""
                limited = plan_limit(description)
                if limited:
                    await ws.send_json(socket_error(limited))
                    continue
                if not job_slots.try_start(subject):
                    await ws.send_json(socket_error("too_many_jobs"))
                    continue
                try:
                    await _run_generation(
                        ws,
                        description,
                        msg.get("quality", "high"),
                        msg.get("voice", "af_heart"),
                        msg.get("voiceover", True),
                        msg.get("captions"),
                    )
                finally:
                    job_slots.finish(subject)

    except WebSocketDisconnect:
        if ws in connected_websockets:
            connected_websockets.remove(ws)
    except Exception:
        log_event("websocket", status="error")
        if ws in connected_websockets:
            connected_websockets.remove(ws)


async def _run_generation(ws, description, quality, voice, include_voiceover, caption_style):
    """Run generation in a thread, send progress via WebSocket."""
    loop = asyncio.get_event_loop()

    def send(status, message="", data=None):
        update = progress_envelope(status, message, data)
        asyncio.run_coroutine_threadsafe(ws.send_json(update), loop)

    def run_sync():
        try:
            send("planning", "Parsing your prompt...")
            p = get_pipeline()

            from the_canvas.prompt_parser import parse_prompt
            plan = parse_prompt(description)

            send("plan", f"Plan: {len(plan.shots)} shots, {plan.total_duration_s}s", {
                "shots": len(plan.shots),
                "duration": plan.total_duration_s,
                "aspect": plan.aspect_ratio,
                "content_type": plan.content_type,
            })

            output = run_create(
                p,
                description,
                quality,
                voice,
                include_voiceover,
                caption_style,
                threading.Event(),
            )

            send("done", "Complete", {"output_path": output})

        except ContentRefused:
            send("error", "", client_code("content_refused"))
            log_event("generate", status="refused", code="content_refused", transport="websocket")
        except JobTimedOut:
            send("error", "", client_code("timed_out"))
            log_event("generate", status="error", code="timed_out", transport="websocket")
        except JobCancelled:
            send("error", "", client_code("cancelled"))
            log_event("generate", status="error", code="cancelled", transport="websocket")
        except Exception as e:
            send("error", "", client_code("generation_failed"))
            log_event(
                "generate",
                status="error",
                transport="websocket",
                error_type=type(e).__name__,
                detail=public_error(e),
            )

    thread = threading.Thread(target=run_sync)
    thread.start()

    while thread.is_alive():
        await asyncio.sleep(1)
        try:
            await ws.send_json({"type": "heartbeat", "status": "generating"})
        except Exception:
            break

    thread.join()


# ─── Startup ───
@app.on_event("startup")
async def startup():
    console.print("\n[bold cyan]═══ The Canvas — Backend ═══[/bold cyan]\n")
    console.print("[green]API: http://localhost:8787[/green]")
    console.print("[green]WebSocket: ws://localhost:8787/ws[/green]")
    console.print("[green]Frontend: http://localhost:3000[/green]\n")


if __name__ == "__main__":
    import uvicorn
    # Inside Docker the process must listen on all container interfaces.
    # The published port in docker-compose is still bound to 127.0.0.1.
    bind_host = os.environ.get("CANVAS_BIND_HOST", "127.0.0.1")
    uvicorn.run(app, host=bind_host, port=8787)
