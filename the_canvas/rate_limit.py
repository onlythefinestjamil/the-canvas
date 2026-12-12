"""In-memory sliding window. No third-party imports."""
import time
from typing import Optional


LOOPBACK = {"127.0.0.1", "::1", "localhost"}


def rate_subject(peer: Optional[str], claimed: Optional[str]) -> str:
    """Use a claimed client id only when the peer is the local proxy."""
    host = (peer or "unknown").strip() or "unknown"
    if host in LOOPBACK and claimed:
        cleaned = claimed.strip()[:80]
        if cleaned:
            return cleaned
    return host


class SlidingWindow:
    def __init__(self, limit: int, window_s: float):
        if limit < 1:
            raise ValueError("limit must be at least 1")
        if window_s <= 0:
            raise ValueError("window_s must be positive")
        self.limit = limit
        self.window_s = window_s
        self._hits: dict[str, list[float]] = {}

    def allow(self, key: str, now: Optional[float] = None) -> bool:
        moment = time.monotonic() if now is None else now
        start = moment - self.window_s
        recent = [t for t in self._hits.get(key, []) if t > start]
        if len(recent) >= self.limit:
            self._hits[key] = recent
            return False
        recent.append(moment)
        self._hits[key] = recent
        return True

    def reset(self) -> None:
        self._hits.clear()
