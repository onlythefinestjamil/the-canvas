"""WebSocket payload shapes shared by the server and tests."""
from typing import Optional


def progress_envelope(status: str, message: str = "", data: Optional[dict] = None) -> dict:
    """Completion and failure use their own types. The UI treats type done/error as terminal."""
    if status == "done":
        msg_type = "done"
    elif status == "error":
        msg_type = "error"
    else:
        msg_type = "progress"
    update = {"type": msg_type, "status": status, "message": message}
    if data:
        update.update(data)
    return update
