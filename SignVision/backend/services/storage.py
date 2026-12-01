from __future__ import annotations

import json
import shutil
from pathlib import Path

from fastapi import HTTPException

from config import get_settings
from schemas.project import ProjectOut, SignRegion, VariationOut
from utils.validation import validate_project_id


def get_storage_dir() -> Path:
    storage = get_settings().storage_dir
    storage.mkdir(parents=True, exist_ok=True)
    return storage


def resolve_project_dir(project_id: str) -> Path:
    validate_project_id(project_id)
    folder = get_storage_dir() / project_id
    if not folder.is_dir():
        raise HTTPException(status_code=404, detail="Project not found.")
    return folder


def read_project_metadata(folder: Path) -> dict:
    metadata_file = folder / "project.json"
    if not metadata_file.is_file():
        raise HTTPException(status_code=404, detail="Project not found.")
    try:
        return json.loads(metadata_file.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=500, detail="Project metadata is corrupted.") from exc


def write_project_metadata(folder: Path, metadata: dict) -> None:
    metadata_file = folder / "project.json"
    temp_file = folder / "project.json.tmp"
    temp_file.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    temp_file.replace(metadata_file)


def build_project_response(metadata: dict) -> ProjectOut:
    pid = metadata["id"]
    history = metadata.get("render_history", [])
    variations: list[VariationOut] = []
    for item in history:
        mode = item.get("mode", "demo")
        is_ai = item.get("is_ai_generated", mode == "ai")
        region_raw = item.get("region")
        region = SignRegion(**region_raw) if isinstance(region_raw, dict) else None
        variations.append(
            VariationOut(
                id=item["id"],
                created_at=item["created_at"],
                mode=mode,
                is_ai_generated=bool(is_ai),
                image_url=f"/api/projects/{pid}/variations/{item['id']}",
                prompt_used=item.get("prompt_used"),
                seed=item.get("seed"),
                inference_time_ms=item.get("inference_time_ms"),
                model_id=item.get("model_id"),
                controlnet_id=item.get("controlnet_id"),
                material=item.get("material"),
                lighting=item.get("lighting"),
                sign_style=item.get("sign_style"),
                sign_color=item.get("sign_color"),
                brand_name=item.get("brand_name"),
                text_overlay_applied=bool(item.get("text_overlay_applied", False)),
                region=region,
                steps=item.get("steps"),
                guidance_scale=item.get("guidance_scale"),
                controlnet_scale=item.get("controlnet_scale"),
                inpaint_strength=item.get("inpaint_strength"),
            )
        )

    preferred_id = metadata.get("preferred_variation_id")
    if preferred_id and not any(v.id == preferred_id for v in variations):
        preferred_id = None

    latest_variation = variations[-1] if variations else None
    active_variation = (
        next((v for v in variations if v.id == preferred_id), latest_variation)
        if variations
        else None
    )

    project_mode = metadata.get("mode")
    project_is_ai = bool(
        metadata.get(
            "is_ai_generated",
            active_variation.is_ai_generated if active_variation else project_mode == "ai",
        )
    )

    region_raw = metadata.get("sign_region")
    sign_region = SignRegion(**region_raw) if isinstance(region_raw, dict) else None

    return ProjectOut(
        id=pid,
        name=metadata.get("name", "Untitled storefront"),
        created_at=metadata["created_at"],
        status=metadata.get("status", "uploaded"),
        mode=project_mode,
        is_ai_generated=project_is_ai,
        store_file=metadata["store_file"],
        sketch_file=metadata["sketch_file"],
        store_url=f"/api/projects/{pid}/storefront",
        sketch_url=f"/api/projects/{pid}/sketch",
        render_url=f"/api/projects/{pid}/render-image" if variations else None,
        preferred_variation_id=preferred_id,
        brand_name=metadata.get("brand_name", ""),
        prompt=metadata.get("prompt", ""),
        sign_color=metadata.get("sign_color", "#173c35"),
        material=metadata.get("material", "Matte painted"),
        lighting=metadata.get("lighting", "Daylight"),
        font_style=metadata.get("font_style", "Sans-serif"),
        sign_style=metadata.get("sign_style", "Modern architectural"),
        sign_size=metadata.get("sign_size", "Standard"),
        sign_position=metadata.get("sign_position", "Center facade"),
        sign_region=sign_region,
        last_error=metadata.get("last_error"),
        variations=variations,
    )


def list_all_projects() -> list[ProjectOut]:
    storage = get_storage_dir()
    projects: list[ProjectOut] = []
    for folder in storage.iterdir():
        if folder.is_dir() and (folder / "project.json").is_file():
            try:
                metadata = read_project_metadata(folder)
                projects.append(build_project_response(metadata))
            except HTTPException:
                continue
    return sorted(projects, key=lambda p: p.created_at, reverse=True)


def delete_project_folder(project_id: str) -> None:
    folder = resolve_project_dir(project_id)
    shutil.rmtree(folder)
