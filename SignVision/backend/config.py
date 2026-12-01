from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

from dotenv import dotenv_values

BACKEND_ROOT = Path(__file__).resolve().parent
ENV_FILE = BACKEND_ROOT / ".env"


@dataclass(frozen=True)
class Settings:
    provider: str
    colab_inference_url: str
    colab_shared_secret: str
    colab_timeout_seconds: float
    storage_dir: Path
    cors_origins: list[str]

    @property
    def colab_url_configured(self) -> bool:
        return bool(self.colab_inference_url)

    @property
    def colab_secret_configured(self) -> bool:
        return bool(self.colab_shared_secret)

    @property
    def colab_host(self) -> str | None:
        if not self.colab_inference_url:
            return None
        parsed = urlparse(self.colab_inference_url)
        return parsed.netloc or self.colab_inference_url


def _read_env_map() -> dict[str, str]:
    file_values: dict[str, str] = {}
    if ENV_FILE.is_file():
        raw = dotenv_values(ENV_FILE)
        file_values = {k: v for k, v in raw.items() if v is not None}
    return file_values


def _get_var(key: str, default: str, file_values: dict[str, str]) -> str:
    # Prefer backend/.env when present so runtime updates via Settings or .env edits take effect immediately;
    # fall back to process environment when not defined in .env.
    if key in file_values and file_values[key] != "":
        return file_values[key]
    env_val = os.getenv(key)
    if env_val is not None and env_val != "":
        return env_val
    return default


def get_settings() -> Settings:
    file_values = _read_env_map()

    provider = _get_var("SIGNVISION_AI_PROVIDER", "colab", file_values).strip().lower()
    if provider not in {"colab", "demo"}:
        provider = "colab"

    raw_url = _get_var("COLAB_INFERENCE_URL", "", file_values).strip().rstrip("/")
    raw_secret = _get_var("COLAB_SHARED_SECRET", "", file_values).strip()

    timeout_str = _get_var("COLAB_TIMEOUT_SECONDS", "180", file_values).strip()
    try:
        timeout = max(15.0, min(600.0, float(timeout_str)))
    except ValueError:
        timeout = 180.0

    storage_raw = _get_var("SIGNVISION_STORAGE", str(BACKEND_ROOT / "data"), file_values).strip()
    storage_path = Path(storage_raw)
    if not storage_path.is_absolute():
        storage_path = (BACKEND_ROOT / storage_path).resolve()
    else:
        storage_path = storage_path.resolve()

    cors_raw = _get_var(
        "SIGNVISION_CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
        file_values,
    )
    cors_origins = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]

    return Settings(
        provider=provider,
        colab_inference_url=raw_url,
        colab_shared_secret=raw_secret,
        colab_timeout_seconds=timeout,
        storage_dir=storage_path,
        cors_origins=cors_origins,
    )


def validate_colab_url(url: str) -> str:
    cleaned = url.strip().rstrip("/")
    if not cleaned:
        raise ValueError("Colab inference URL cannot be empty.")
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"https", "http"} or not parsed.netloc:
        raise ValueError("Colab inference URL must be a valid http:// or https:// URL.")
    return cleaned


def update_colab_env(colab_url: str, shared_secret: str | None = None) -> Settings:
    cleaned_url = validate_colab_url(colab_url)
    existing_lines: list[str] = []
    if ENV_FILE.is_file():
        existing_lines = ENV_FILE.read_text(encoding="utf-8").splitlines()

    updates: dict[str, str] = {
        "SIGNVISION_AI_PROVIDER": "colab",
        "COLAB_INFERENCE_URL": cleaned_url,
    }
    if shared_secret is not None and shared_secret.strip():
        updates["COLAB_SHARED_SECRET"] = shared_secret.strip()

    written_keys: set[str] = set()
    new_lines: list[str] = []
    for line in existing_lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in line:
            new_lines.append(line)
            continue
        key = line.split("=", 1)[0].strip()
        if key in updates:
            new_lines.append(f"{key}={updates[key]}")
            written_keys.add(key)
        else:
            new_lines.append(line)

    for key, val in updates.items():
        if key not in written_keys:
            new_lines.append(f"{key}={val}")

    ENV_FILE.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
    return get_settings()
