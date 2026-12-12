"""Run one generation with cancel, timeout, a single retry, and temp cleanup."""
import os
import threading
import time
from collections.abc import Callable


class TransientFailure(Exception):
    """A failure that may succeed if the same job is tried once more."""


class JobCancelled(Exception):
    def __init__(self) -> None:
        super().__init__("cancelled")


class JobTimedOut(Exception):
    def __init__(self) -> None:
        super().__init__("timed_out")


def stale_after_s() -> float:
    raw = os.environ.get("CANVAS_STALE_AFTER_S", "86400").strip()
    try:
        value = float(raw)
    except ValueError:
        return 86400.0
    return value if value >= 0 else 86400.0


def job_timeout_s() -> float:
    raw = os.environ.get("CANVAS_JOB_TIMEOUT_S", "1800").strip()
    try:
        value = float(raw)
    except ValueError:
        return 1800.0
    return value if value > 0 else 1800.0


def cleanup_stale(directory: str, max_age_s: float, now: float | None = None) -> list[str]:
    """Delete files under directory that are older than max_age_s. Does not follow links."""
    removed: list[str] = []
    if not directory or not os.path.isdir(directory):
        return removed
    current = time.time() if now is None else now
    for root, dirs, files in os.walk(directory, topdown=False):
        dirs[:] = [name for name in dirs if not os.path.islink(os.path.join(root, name))]
        for name in files:
            path = os.path.join(root, name)
            if os.path.islink(path):
                continue
            try:
                if current - os.path.getmtime(path) >= max_age_s:
                    os.remove(path)
                    removed.append(path)
            except OSError:
                continue
    return removed


class JobRunner:
    def __init__(self, timeout_s: float, retries: int = 1):
        self.timeout_s = timeout_s
        self.retries = retries if retries >= 0 else 0

    def run(self, work: Callable[[threading.Event], str], cancel: threading.Event, scratch_dir: str = "") -> str:
        last: Exception | None = None
        for attempt in range(self.retries + 1):
            if cancel.is_set():
                cleanup_stale(scratch_dir, 0)
                raise JobCancelled()
            try:
                return self._call(work, cancel)
            except TransientFailure as exc:
                last = exc
                if attempt >= self.retries:
                    cleanup_stale(scratch_dir, 0)
                    raise
            except JobTimedOut:
                cleanup_stale(scratch_dir, 0)
                raise
            except JobCancelled:
                cleanup_stale(scratch_dir, 0)
                raise
        if last:
            raise last
        raise TransientFailure()

    def _call(self, work: Callable[[threading.Event], str], cancel: threading.Event) -> str:
        box: dict[str, object] = {}

        def target() -> None:
            try:
                box["value"] = work(cancel)
            except Exception as exc:
                box["error"] = exc

        thread = threading.Thread(target=target, daemon=True)
        thread.start()
        thread.join(self.timeout_s)
        if thread.is_alive():
            cancel.set()
            thread.join(0.2)
            raise JobTimedOut()
        if "error" in box:
            error = box["error"]
            if isinstance(error, Exception):
                raise error
            raise TransientFailure()
        value = box.get("value")
        if not isinstance(value, str):
            raise TransientFailure()
        return value
