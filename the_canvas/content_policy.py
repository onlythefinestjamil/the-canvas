"""Baseline prompt blocklist. Jamil should edit the phrases. This is not a moderation API."""
import os
import re
from collections.abc import Iterable

# A short baseline. Substring match, after lowercasing and collapsing whitespace.
# "a child painting" does not match. Add phrases in content_blocklist.txt or CANVAS_BLOCKLIST.
DEFAULT_PHRASES = (
    "child sexual",
    "child porn",
    "csam",
    "underage sex",
    "underage porn",
    "sexual abuse of a minor",
    "rape of a child",
)


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def _read_file(path: str) -> list[str]:
    try:
        with open(path, encoding="utf-8") as handle:
            lines = handle.readlines()
    except OSError:
        return []
    phrases = []
    for line in lines:
        stripped = line.split("#", 1)[0].strip()
        if stripped:
            phrases.append(_normalize(stripped))
    return phrases


def load_phrases(extra: Iterable[str] | None = None, blocklist_file: str | None = None) -> list[str]:
    phrases = [_normalize(item) for item in DEFAULT_PHRASES]
    default_file = os.environ.get("CANVAS_BLOCKLIST_FILE", "content_blocklist.txt")
    path = default_file if blocklist_file is None else blocklist_file
    if path:
        phrases.extend(_read_file(path))
    raw_extra = os.environ.get("CANVAS_BLOCKLIST", "")
    phrases.extend(_normalize(part) for part in raw_extra.split(",") if part.strip())
    if extra:
        phrases.extend(_normalize(part) for part in extra if part and part.strip())
    # Longest first so a specific phrase is the one we would log, if we logged it. We do not.
    unique = sorted({item for item in phrases if item}, key=len, reverse=True)
    return unique


def prompt_refusal(text: object, extra: Iterable[str] | None = None, blocklist_file: str | None = None) -> str | None:
    """Return content_refused when the prompt matches the blocklist. Does not log the prompt."""
    if not isinstance(text, str) or not text.strip():
        return None
    haystack = _normalize(text)
    for phrase in load_phrases(extra, blocklist_file):
        if phrase in haystack:
            return "content_refused"
    return None
