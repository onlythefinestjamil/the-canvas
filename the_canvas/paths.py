"""Path helpers with no heavy imports, so tests can run without the ML stack."""
import os
import re
from typing import Optional


def model_folder(repo_id: str) -> str:
    """Directory name for a Hugging Face repo. Must match the download scripts."""
    cleaned = (repo_id or "").replace("\\", "/").strip().strip("/")
    folder = re.sub(r"[^A-Za-z0-9._-]+", "_", cleaned.replace("/", "_")).strip("._")
    return (folder[:120] or "model")


def project_slug(title: str) -> str:
    """Filesystem-safe project name. Always returns a non-empty slug."""
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", title or "").strip("_")
    return (cleaned[:40] or "canvas")


def resolve_dir(yaml_value: Optional[str], env_name: str, default: str) -> str:
    """Env override, then config value, then a relative default. Never assumes H:."""
    env = os.environ.get(env_name, "").strip()
    if env:
        return env
    if yaml_value and str(yaml_value).strip():
        return str(yaml_value).strip()
    return default
