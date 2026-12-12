"""Path helpers with no heavy imports, so tests can run without the ML stack."""
import os
import re


def model_folder(repo_id: str) -> str:
    """Directory name for a Hugging Face repo. Must match the download scripts."""
    cleaned = (repo_id or "").replace("\\", "/").strip().strip("/")
    folder = re.sub(r"[^A-Za-z0-9._-]+", "_", cleaned.replace("/", "_")).strip("._")
    return (folder[:120] or "model")


def project_slug(title: str) -> str:
    """Filesystem-safe project name. Always returns a non-empty slug."""
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", title or "").strip("_")
    return (cleaned[:40] or "canvas")


_SAFE_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,120}")


def safe_output_name(name: str) -> str | None:
    """A single path segment. Directory pieces and '..' are rejected."""
    if not isinstance(name, str):
        return None
    if "/" in name or "\\" in name or name in {".", ".."} or ".." in name:
        return None
    if not _SAFE_NAME.fullmatch(name):
        return None
    return name


def resolve_dir(yaml_value: str | None, env_name: str, default: str) -> str:
    """Env override, then config value, then a relative default. Never assumes H:."""
    env = os.environ.get(env_name, "").strip()
    if env:
        return env
    if yaml_value and str(yaml_value).strip():
        return str(yaml_value).strip()
    return default
