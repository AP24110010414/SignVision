from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

ColabConnectionState = Literal[
    "not_connected",
    "connecting",
    "connected",
    "model_loading",
    "ready",
    "disconnected",
    "auth_failed",
    "generation_failed",
]

STATUS_LABELS: dict[ColabConnectionState, str] = {
    "not_connected": "Not Connected",
    "connecting": "Connecting",
    "connected": "Connected",
    "model_loading": "Model Loading",
    "ready": "Ready for Generation",
    "disconnected": "Disconnected",
    "auth_failed": "Authentication Failed",
    "generation_failed": "Generation Failed",
}


class ColabStatusResponse(BaseModel):
    state: ColabConnectionState
    label: str
    provider: str
    url_configured: bool
    secret_configured: bool
    colab_host: str | None = None
    pipeline_loaded: bool = False
    gpu_name: str | None = None
    vram_gb: float | None = None
    model_id: str | None = None
    controlnet_id: str | None = None
    message: str
    checked_at: str


class ColabConfigUpdateRequest(BaseModel):
    colab_inference_url: str = Field(min_length=8, max_length=300)
    colab_shared_secret: str | None = Field(default=None, max_length=256)
