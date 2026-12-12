"""Local job quotas. Until there are real accounts, the subject is the same client key as the rate limit."""
import os
import re


def _int_env(name: str, default: int) -> int:
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError:
        return default
    return value if value > 0 else default


def max_concurrent() -> int:
    return _int_env("CANVAS_MAX_CONCURRENT", 1)


def max_duration_s() -> float:
    return float(_int_env("CANVAS_MAX_DURATION_S", 120))


def max_edge() -> int:
    return _int_env("CANVAS_MAX_EDGE", 1920)


def parse_resolution(value: str) -> tuple[int, int]:
    match = re.fullmatch(r"(\d+)x(\d+)", (value or "").strip())
    if not match:
        return 0, 0
    return int(match.group(1)), int(match.group(2))


def size_error(duration_s: float, width: int, height: int, *, duration_cap: float, edge_cap: int) -> str | None:
    if duration_s > duration_cap:
        return "duration_too_long"
    if width > edge_cap or height > edge_cap:
        return "resolution_too_high"
    return None


class JobSlots:
    """How many generations one subject may have running at once."""

    def __init__(self, limit: int):
        self.limit = limit if limit > 0 else 1
        self._active: dict[str, int] = {}

    def try_start(self, subject: str) -> bool:
        count = self._active.get(subject, 0)
        if count >= self.limit:
            return False
        self._active[subject] = count + 1
        return True

    def finish(self, subject: str) -> None:
        count = self._active.get(subject, 0)
        if count <= 1:
            self._active.pop(subject, None)
            return
        self._active[subject] = count - 1
