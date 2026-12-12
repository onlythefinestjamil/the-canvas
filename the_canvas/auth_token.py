"""Shared-secret check for the local generation API. No third-party imports."""
import os
import secrets
from typing import Optional


def expected_token() -> str:
    return os.environ.get("CANVAS_API_TOKEN", "").strip()


def token_ok(presented: Optional[str]) -> bool:
    expected = expected_token()
    if not expected or presented is None:
        return False
    got = str(presented).strip()
    if got.lower().startswith("bearer "):
        got = got[7:].strip()
    if len(got) != len(expected):
        return False
    return secrets.compare_digest(got, expected)
