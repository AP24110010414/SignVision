from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

import httpx

from config import Settings, get_settings
from schemas.colab import STATUS_LABELS, ColabConnectionState, ColabStatusResponse


class ColabInferenceError(Exception):
    def __init__(self, message: str, status_code: int = 502, state: ColabConnectionState = "generation_failed"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.state = state


@dataclass
class ColabInferenceResult:
    image_bytes: bytes
    seed: int | None
    inference_time_ms: int | None
    model_id: str | None
    controlnet_id: str | None


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _status_response(
    settings: Settings,
    state: ColabConnectionState,
    message: str,
    *,
    pipeline_loaded: bool = False,
    gpu_name: str | None = None,
    vram_gb: float | None = None,
    model_id: str | None = None,
    controlnet_id: str | None = None,
) -> ColabStatusResponse:
    return ColabStatusResponse(
        state=state,
        label=STATUS_LABELS[state],
        provider=settings.provider,
        url_configured=settings.colab_url_configured,
        secret_configured=settings.colab_secret_configured,
        colab_host=settings.colab_host,
        pipeline_loaded=pipeline_loaded,
        gpu_name=gpu_name,
        vram_gb=vram_gb,
        model_id=model_id,
        controlnet_id=controlnet_id,
        message=message,
        checked_at=_now_iso(),
    )


async def check_colab_status() -> ColabStatusResponse:
    settings = get_settings()

    if not settings.colab_url_configured:
        return _status_response(
            settings,
            "not_connected",
            "Colab endpoint URL is not configured yet. Start signvision_colab_inference.ipynb in Google Colab and add COLAB_INFERENCE_URL and COLAB_SHARED_SECRET.",
        )

    if not settings.colab_secret_configured:
        return _status_response(
            settings,
            "auth_failed",
            "COLAB_SHARED_SECRET is missing in backend/.env. Copy the generated secret from Step 5 of the Colab notebook.",
        )

    base_url = settings.colab_inference_url
    headers = {"X-SignVision-Secret": settings.colab_shared_secret}

    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(12.0, connect=8.0), follow_redirects=True) as client:
            health_resp = await client.get(f"{base_url}/health")
            if health_resp.status_code == 404:
                return _status_response(
                    settings,
                    "disconnected",
                    "Tunnel responded, but the SignVision Colab API endpoints were not found. Ensure Step 5 is running.",
                )
            if health_resp.status_code >= 500:
                return _status_response(
                    settings,
                    "disconnected",
                    f"Colab tunnel returned HTTP {health_resp.status_code}. The Colab runtime may have expired or stopped.",
                )

            health_data = health_resp.json()
            auth_resp = await client.get(f"{base_url}/verify-auth", headers=headers)
    except httpx.TimeoutException:
        return _status_response(
            settings,
            "disconnected",
            "Timed out reaching the Colab tunnel URL. The Colab session may have expired or the tunnel stopped.",
        )
    except httpx.RequestError as exc:
        return _status_response(
            settings,
            "disconnected",
            f"Unable to connect to Colab tunnel ({exc.__class__.__name__}). Verify the URL and that Colab is running.",
        )
    except ValueError:
        return _status_response(
            settings,
            "disconnected",
            "Received an unexpected non-JSON response from the tunnel URL. The Colab session may have expired.",
        )

    gpu_name = health_data.get("gpu_name")
    vram_gb = health_data.get("vram_gb")
    model_id = health_data.get("model_id")
    controlnet_id = health_data.get("controlnet_id")
    pipeline_loaded = bool(health_data.get("pipeline_loaded", False))
    remote_status = health_data.get("status", "unknown")

    if auth_resp.status_code in {401, 403}:
        return _status_response(
            settings,
            "auth_failed",
            "Colab server is reachable, but COLAB_SHARED_SECRET did not match. Copy the latest token from Step 5 of your Colab notebook.",
            pipeline_loaded=pipeline_loaded,
            gpu_name=gpu_name,
            vram_gb=vram_gb,
            model_id=model_id,
            controlnet_id=controlnet_id,
        )

    if auth_resp.status_code != 200:
        return _status_response(
            settings,
            "disconnected",
            f"Colab authentication check returned HTTP {auth_resp.status_code}.",
            pipeline_loaded=pipeline_loaded,
            gpu_name=gpu_name,
            vram_gb=vram_gb,
            model_id=model_id,
            controlnet_id=controlnet_id,
        )

    if remote_status == "model_loading" or not pipeline_loaded:
        if remote_status == "error":
            return _status_response(
                settings,
                "generation_failed",
                f"Colab failed to load diffusion models: {health_data.get('error') or 'Unknown model error'}",
                pipeline_loaded=False,
                gpu_name=gpu_name,
                vram_gb=vram_gb,
                model_id=model_id,
                controlnet_id=controlnet_id,
            )
        return _status_response(
            settings,
            "model_loading",
            "Connected to Colab runtime; Stable Diffusion 1.5 + ControlNet models are still loading into GPU memory.",
            pipeline_loaded=False,
            gpu_name=gpu_name,
            vram_gb=vram_gb,
            model_id=model_id,
            controlnet_id=controlnet_id,
        )

    return _status_response(
        settings,
        "ready",
        f"Connected to {gpu_name or 'Colab GPU'} and ready for AI storefront generation.",
        pipeline_loaded=True,
        gpu_name=gpu_name,
        vram_gb=vram_gb,
        model_id=model_id,
        controlnet_id=controlnet_id,
    )


async def run_colab_inpainting(
    *,
    init_image_png: bytes,
    mask_image_png: bytes,
    control_image_png: bytes,
    prompt: str,
    negative_prompt: str,
    width: int,
    height: int,
    num_inference_steps: int,
    guidance_scale: float,
    controlnet_conditioning_scale: float,
    strength: float,
    seed: int | None,
) -> ColabInferenceResult:
    settings = get_settings()

    if not settings.colab_url_configured:
        raise ColabInferenceError(
            "Colab inference URL is not configured. Open Settings -> Colab Connection to connect your Colab GPU runtime.",
            status_code=503,
            state="not_connected",
        )
    if not settings.colab_secret_configured:
        raise ColabInferenceError(
            "Colab shared secret is not configured in backend/.env.",
            status_code=401,
            state="auth_failed",
        )

    headers = {"X-SignVision-Secret": settings.colab_shared_secret}
    files = {
        "image": ("storefront.png", init_image_png, "image/png"),
        "mask_image": ("mask.png", mask_image_png, "image/png"),
        "control_image": ("control_scribble.png", control_image_png, "image/png"),
    }
    data: dict[str, str] = {
        "prompt": prompt,
        "negative_prompt": negative_prompt,
        "width": str(width),
        "height": str(height),
        "num_inference_steps": str(num_inference_steps),
        "guidance_scale": str(guidance_scale),
        "controlnet_conditioning_scale": str(controlnet_conditioning_scale),
        "strength": str(strength),
    }
    if seed is not None:
        data["seed"] = str(seed)

    timeout = httpx.Timeout(settings.colab_timeout_seconds, connect=12.0)
    try:
        async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
            response = await client.post(
                f"{settings.colab_inference_url}/generate",
                headers=headers,
                files=files,
                data=data,
            )
    except httpx.TimeoutException as exc:
        raise ColabInferenceError(
            f"Colab inference timed out after {int(settings.colab_timeout_seconds)}s. Try fewer inference steps or check if the Colab session disconnected.",
            status_code=504,
            state="generation_failed",
        ) from exc
    except httpx.RequestError as exc:
        raise ColabInferenceError(
            f"Could not reach the Colab inference server ({exc.__class__.__name__}). Your Colab session or tunnel URL may have expired.",
            status_code=503,
            state="disconnected",
        ) from exc

    if response.status_code in {401, 403}:
        raise ColabInferenceError(
            "Colab authentication failed. Update COLAB_SHARED_SECRET from Step 5 of your Colab notebook.",
            status_code=401,
            state="auth_failed",
        )

    if response.status_code == 503:
        detail = _extract_detail(response, "Colab diffusion pipeline or GPU is not ready yet.")
        raise ColabInferenceError(detail, status_code=503, state="model_loading")

    if response.status_code >= 400:
        detail = _extract_detail(response, f"Colab server returned HTTP {response.status_code}.")
        raise ColabInferenceError(detail, status_code=502, state="generation_failed")

    content_type = response.headers.get("content-type", "")
    if "image/png" not in content_type or not response.content:
        raise ColabInferenceError(
            "Colab server returned an invalid or empty image response.",
            status_code=502,
            state="generation_failed",
        )

    seed_hdr = response.headers.get("X-Seed")
    time_hdr = response.headers.get("X-Inference-Time-Ms")
    return ColabInferenceResult(
        image_bytes=response.content,
        seed=int(seed_hdr) if seed_hdr and seed_hdr.isdigit() else seed,
        inference_time_ms=int(time_hdr) if time_hdr and time_hdr.isdigit() else None,
        model_id=response.headers.get("X-Model-Id"),
        controlnet_id=response.headers.get("X-ControlNet-Id"),
    )


def _extract_detail(response: httpx.Response, fallback: str) -> str:
    try:
        payload = response.json()
        if isinstance(payload, dict) and payload.get("detail"):
            return str(payload["detail"])
    except ValueError:
        pass
    return fallback
