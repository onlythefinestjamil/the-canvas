"""Request checks and log lines that never include prompts or secrets."""
import json
import re
from typing import Optional

MAX_DESCRIPTION = 4000
MAX_BODY_BYTES = 64_000
_VOICE = re.compile(r"^[A-Za-z0-9_]{1,32}$")
_PATH = re.compile(r"(?:[A-Za-z]:\\[^\s]+|/(?:[\w.-]+/)+[\w.-]+)")
_SECRET = re.compile(r"(?i)(bearer\s+\S+|api[_-]?key\s*[:=]\s*\S+|token\s*[:=]\s*\S+)")
_BANNED_LOG_KEYS = {
    "prompt",
    "description",
    "token",
    "authorization",
    "password",
    "api_key",
    "secret",
}


def body_size_error(content_length: Optional[str], actual_bytes: Optional[int] = None) -> Optional[str]:
    """Reject a declared or actual body over the limit, including a missing or junk length."""
    if content_length is not None and content_length != "":
        try:
            declared = int(content_length)
        except ValueError:
            return "Request is too large."
        if declared < 0 or declared > MAX_BODY_BYTES:
            return "Request is too large."
    if actual_bytes is not None and actual_bytes > MAX_BODY_BYTES:
        return "Request is too large."
    return None


def generation_error(
    description: object,
    quality: object,
    voice: object,
    captions: object,
) -> Optional[str]:
    if not isinstance(description, str) or not description.strip():
        return "need_description"
    if len(description) > MAX_DESCRIPTION:
        return "description_too_long"
    if quality not in {"high", "fast"}:
        return "bad_quality"
    if not isinstance(voice, str) or not _VOICE.match(voice):
        return "bad_voice"
    if captions not in {None, "", "bold", "hud", "clean"}:
        return "bad_captions"
    return None


def client_code(code: str) -> dict:
    """Body sent to browsers. The value is a code, never exception text."""
    allowed = {
        "need_description",
        "description_too_long",
        "bad_quality",
        "bad_voice",
        "bad_captions",
        "request_too_large",
        "invalid_json",
        "unauthorized",
        "rate_limited",
        "generation_failed",
        "unavailable",
        "not_found",
    }
    safe = code if code in allowed else "generation_failed"
    return {"code": safe}


def public_error(exc: BaseException) -> str:
    line = str(exc).splitlines()[0] if str(exc) else ""
    line = _SECRET.sub("[redacted]", line)
    line = _PATH.sub("[path]", line)
    line = line.strip()
    if not line or "Traceback" in line or len(line) > 180:
        return "Generation failed. Try again, or check that the engine is running."
    return line


def log_event(event: str, **fields: object) -> None:
    payload = {"event": event}
    for key, value in fields.items():
        if key in _BANNED_LOG_KEYS:
            continue
        payload[key] = value
    print(json.dumps(payload, default=str), flush=True)
