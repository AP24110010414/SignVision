from __future__ import annotations

from fastapi import APIRouter, HTTPException

from config import get_settings, update_colab_env
from schemas.colab import ColabConfigUpdateRequest, ColabStatusResponse
from services.colab_client import check_colab_status

router = APIRouter(prefix="/api", tags=["Health & Colab"])


@router.get("/health", summary="Local API & configuration health check")
async def health() -> dict:
    settings = get_settings()
    return {
        "status": "ok",
        "provider": settings.provider,
        "mode": "colab" if settings.colab_url_configured else "unconfigured",
        "colab_url_configured": settings.colab_url_configured,
        "colab_secret_configured": settings.colab_secret_configured,
        "colab_host": settings.colab_host,
    }


@router.get("/colab/status", response_model=ColabStatusResponse, summary="Verify Google Colab GPU server connection")
async def colab_status() -> ColabStatusResponse:
    return await check_colab_status()


@router.post("/colab/config", response_model=ColabStatusResponse, summary="Save Colab tunnel URL and secret to backend/.env")
async def colab_config(payload: ColabConfigUpdateRequest) -> ColabStatusResponse:
    try:
        update_colab_env(
            colab_url=payload.colab_inference_url,
            shared_secret=payload.colab_shared_secret,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return await check_colab_status()
