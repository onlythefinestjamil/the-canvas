"""Shared-secret and short-lived ticket checks. No third-party imports.

CANVAS_API_TOKEN stays on the server. Browsers on the fallback page receive
a short-lived HMAC ticket. The Next app never sees either value; it attaches
the master token only inside its own server process.
"""
import base64
import hashlib
import hmac
import os
import secrets
import time
from typing import Optional

TICKET_TTL_S = 120


def expected_token() -> str:
    return os.environ.get("CANVAS_API_TOKEN", "").strip()


def _strip_bearer(presented: str) -> str:
    got = presented.strip()
    if got.lower().startswith("bearer "):
        return got[7:].strip()
    return got


def master_token_ok(presented: Optional[str]) -> bool:
    """True only for the raw install secret. Tickets do not pass."""
    expected = expected_token()
    if not expected or presented is None:
        return False
    got = _strip_bearer(str(presented))
    if len(got) != len(expected):
        return False
    return secrets.compare_digest(got, expected)


def mint_ticket(ttl_s: int = TICKET_TTL_S, now: Optional[float] = None) -> str:
    """HMAC ticket. The master secret is the key and is not embedded."""
    expected = expected_token()
    if not expected:
        raise RuntimeError("CANVAS_API_TOKEN is not set")
    if ttl_s <= 0:
        raise ValueError("ttl_s must be positive")
    exp = int((now if now is not None else time.time()) + ttl_s)
    nonce = secrets.token_hex(8)
    payload = f"{exp}.{nonce}".encode("ascii")
    sig = hmac.new(expected.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    body = base64.urlsafe_b64encode(payload).decode("ascii").rstrip("=")
    return f"{body}.{sig}"


def ticket_ok(presented: Optional[str], now: Optional[float] = None) -> bool:
    expected = expected_token()
    if not expected or presented is None:
        return False
    got = _strip_bearer(str(presented))
    if "." not in got:
        return False
    body, sig = got.rsplit(".", 1)
    if not body or not sig:
        return False
    pad = "=" * (-len(body) % 4)
    try:
        payload = base64.urlsafe_b64decode(body + pad)
    except Exception:
        return False
    expected_sig = hmac.new(expected.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected_sig, sig):
        return False
    try:
        exp_s, _nonce = payload.decode("ascii").split(".", 1)
        exp = int(exp_s)
    except Exception:
        return False
    current = time.time() if now is None else now
    return exp >= int(current)


def token_ok(presented: Optional[str], now: Optional[float] = None) -> bool:
    """Accept the master secret (server-to-server) or an unexpired ticket."""
    if master_token_ok(presented):
        return True
    return ticket_ok(presented, now=now)
