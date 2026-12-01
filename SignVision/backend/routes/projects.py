from __future__ import annotations

import io
import logging
import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response
from PIL import Image

from schemas.project import ProjectOut, RenderOptions, SignRegion
from services.colab_client import ColabInferenceError, run_colab_inpainting
from services.demo_renderer import render_demo_composite
from services.preprocessing import (
    apply_brand_text_overlay,
    composite_inpaint_result,
    prepare_diffusion_inputs,
    resolve_sign_region,
    suggest_sign_region,
)
from services.prompt_builder import build_generation_prompts
from services.storage import (
    build_project_response,
    delete_project_folder,
    get_storage_dir,
    list_all_projects,
    read_project_metadata,
    resolve_project_dir,
    write_project_metadata,
)
from utils.validation import validate_image_upload, validate_variation_id

logger = logging.getLogger("signvision.projects")
router = APIRouter(prefix="/api/projects", tags=["Projects & Generation"])


@router.get("", response_model=list[ProjectOut], summary="List all saved storefront projects")
def list_projects() -> list[ProjectOut]:
    return list_all_projects()


@router.post("", response_model=ProjectOut, summary="Create a new project with storefront & sketch images")
async def create_project(
    storefront: Annotated[UploadFile, File()],
    sketch: Annotated[UploadFile, File()],
    name: Annotated[str, Form()] = "Untitled storefront",
) -> ProjectOut:
    cleaned_name = name.strip() or "Untitled storefront"
    storefront_bytes, storefront_ext, _ = await validate_image_upload(storefront, label="storefront photo")
    sketch_bytes, sketch_ext, _ = await validate_image_upload(sketch, label="signage sketch")

    identifier = uuid.uuid4().hex
    storage = get_storage_dir()
    folder = storage / identifier
    folder.mkdir(parents=True, exist_ok=False)

    store_file = f"storefront{storefront_ext}"
    sketch_file = f"sketch{sketch_ext}"
    (folder / store_file).write_bytes(storefront_bytes)
    (folder / sketch_file).write_bytes(sketch_bytes)

    suggested = suggest_sign_region(folder / store_file)
    metadata = {
        "id": identifier,
        "name": cleaned_name[:100],
        "created_at": datetime.now(timezone.utc).isoformat(),
        "status": "uploaded",
        "mode": None,
        "is_ai_generated": False,
        "store_file": store_file,
        "sketch_file": sketch_file,
        "brand_name": "",
        "prompt": "",
        "sign_color": "#173c35",
        "material": "Matte painted",
        "lighting": "Daylight",
        "font_style": "Sans-serif",
        "sign_style": "Modern architectural",
        "sign_size": "Standard",
        "sign_position": "Center facade",
        "sign_region": suggested.model_dump(),
        "render_history": [],
    }
    write_project_metadata(folder, metadata)
    return build_project_response(metadata)


@router.get("/{project_id}", response_model=ProjectOut, summary="Get project details & variations")
def get_project(project_id: str) -> ProjectOut:
    folder = resolve_project_dir(project_id)
    return build_project_response(read_project_metadata(folder))


@router.delete("/{project_id}", summary="Delete a project and its stored files")
def delete_project(project_id: str) -> dict:
    delete_project_folder(project_id)
    return {"deleted": True, "id": project_id}


@router.get("/{project_id}/suggest-region", response_model=SignRegion, summary="Suggest signage fascia region on storefront")
def get_suggested_region(project_id: str) -> SignRegion:
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    return suggest_sign_region(folder / metadata["store_file"])


@router.get("/{project_id}/storefront", summary="Download original storefront image")
def get_storefront(project_id: str) -> FileResponse:
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    return FileResponse(folder / metadata["store_file"])


@router.get("/{project_id}/sketch", summary="Download original signage sketch image")
def get_sketch(project_id: str) -> FileResponse:
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    return FileResponse(folder / metadata["sketch_file"])


@router.get("/{project_id}/render-image", summary="Get latest or preferred rendered storefront image")
def get_render(project_id: str) -> FileResponse:
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    history = metadata.get("render_history", [])
    if not history:
        raise HTTPException(status_code=404, detail="This project does not have a render yet.")
    preferred_id = metadata.get("preferred_variation_id")
    chosen = next((item for item in history if item["id"] == preferred_id), history[-1])
    return FileResponse(folder / chosen["file"], media_type="image/png")


@router.get("/{project_id}/variations/{variation_id}", summary="Get a specific render variation image")
def get_variation(project_id: str, variation_id: str) -> FileResponse:
    validate_variation_id(variation_id)
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    variation = next(
        (item for item in metadata.get("render_history", []) if item["id"] == variation_id),
        None,
    )
    if variation is None:
        raise HTTPException(status_code=404, detail="Render variation not found.")
    return FileResponse(folder / variation["file"], media_type="image/png")


@router.post("/{project_id}/variations/{variation_id}/select", response_model=ProjectOut, summary="Mark a variation as preferred")
def select_preferred_variation(project_id: str, variation_id: str) -> ProjectOut:
    validate_variation_id(variation_id)
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    history = metadata.get("render_history", [])
    if not any(item["id"] == variation_id for item in history):
        raise HTTPException(status_code=404, detail="Render variation not found.")
    metadata["preferred_variation_id"] = variation_id
    write_project_metadata(folder, metadata)
    return build_project_response(metadata)


@router.get("/{project_id}/download", summary="Download generated render as PNG or JPG")
def download_render(
    project_id: str,
    variation_id: str | None = None,
    image_format: str = Query(default="png", alias="format"),
) -> Response:
    if image_format not in {"png", "jpg"}:
        raise HTTPException(status_code=422, detail="Choose PNG or JPG format.")
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    history = metadata.get("render_history", [])
    if variation_id:
        validate_variation_id(variation_id)
        variation = next((item for item in history if item["id"] == variation_id), None)
    else:
        preferred_id = metadata.get("preferred_variation_id")
        variation = next((item for item in history if item["id"] == preferred_id), history[-1] if history else None)

    if variation is None:
        raise HTTPException(status_code=404, detail="This project does not have a render yet.")

    if image_format == "jpg":
        image_buffer = io.BytesIO()
        with Image.open(folder / variation["file"]) as image:
            image.convert("RGB").save(image_buffer, format="JPEG", quality=95, optimize=True)
        return Response(
            content=image_buffer.getvalue(),
            media_type="image/jpeg",
            headers={
                "Content-Disposition": (
                    f'attachment; filename="signvision-{project_id[:8]}-{variation["id"][:8]}.jpg"'
                )
            },
        )

    return FileResponse(
        folder / variation["file"],
        media_type="image/png",
        filename=f"signvision-{project_id[:8]}-{variation['id'][:8]}.png",
    )


@router.post("/{project_id}/preview-scribble", summary="Preview preprocessed ControlNet scribble alignment")
def preview_scribble(project_id: str, options: RenderOptions) -> Response:
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    prepared = prepare_diffusion_inputs(
        folder / metadata["store_file"],
        folder / metadata["sketch_file"],
        options,
    )
    return Response(content=prepared.control_image_png, media_type="image/png")


@router.post("/{project_id}/render", response_model=ProjectOut, summary="Generate storefront preview via Colab AI or Demo mode")
async def render_project(project_id: str, options: RenderOptions) -> ProjectOut:
    folder = resolve_project_dir(project_id)
    metadata = read_project_metadata(folder)
    store_path = folder / metadata["store_file"]
    sketch_path = folder / metadata["sketch_file"]

    variation_id = uuid.uuid4().hex
    image_file = f"render-{variation_id}.png"

    if options.generation_mode == "ai":
        try:
            prepared = prepare_diffusion_inputs(store_path, sketch_path, options)
            positive_prompt, negative_prompt = build_generation_prompts(options)
            inference = await run_colab_inpainting(
                init_image_png=prepared.init_image_png,
                mask_image_png=prepared.mask_image_png,
                control_image_png=prepared.control_image_png,
                prompt=positive_prompt,
                negative_prompt=negative_prompt,
                width=prepared.work_width,
                height=prepared.work_height,
                num_inference_steps=options.num_inference_steps,
                guidance_scale=options.guidance_scale,
                controlnet_conditioning_scale=options.controlnet_conditioning_scale,
                strength=options.inpaint_strength,
                seed=options.seed,
            )
            result_img = composite_inpaint_result(prepared, inference.image_bytes)
            text_overlay_applied = False
            if options.apply_text_overlay and options.brand_name.strip():
                result_img = apply_brand_text_overlay(
                    result_img,
                    prepared.region,
                    options.brand_name,
                    options.sign_color,
                    options.font_style,
                )
                text_overlay_applied = True
            result_img.save(folder / image_file, format="PNG", optimize=True)
        except ColabInferenceError as exc:
            logger.warning("Colab inference failed for project %s: %s", project_id, exc.message)
            metadata["status"] = "failed"
            metadata["last_error"] = exc.message
            write_project_metadata(folder, metadata)
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
        except Exception as exc:
            logger.exception("Unexpected AI rendering error for project %s", project_id)
            metadata["status"] = "failed"
            metadata["last_error"] = f"AI rendering preprocessing/compositing failed: {exc}"
            write_project_metadata(folder, metadata)
            raise HTTPException(
                status_code=500,
                detail=f"AI rendering failed during local processing: {exc}",
            ) from exc

        variation_entry = {
            "id": variation_id,
            "file": image_file,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "mode": "ai",
            "is_ai_generated": True,
            "prompt_used": positive_prompt,
            "seed": inference.seed,
            "inference_time_ms": inference.inference_time_ms,
            "model_id": inference.model_id or "stable-diffusion-v1-5/stable-diffusion-inpainting",
            "controlnet_id": inference.controlnet_id or "lllyasviel/control_v11p_sd15_scribble",
            "material": options.material,
            "lighting": options.lighting,
            "sign_style": options.sign_style,
            "sign_color": options.sign_color,
            "brand_name": options.brand_name.strip(),
            "text_overlay_applied": text_overlay_applied,
            "region": prepared.region.model_dump(),
            "steps": options.num_inference_steps,
            "guidance_scale": options.guidance_scale,
            "controlnet_scale": options.controlnet_conditioning_scale,
            "inpaint_strength": options.inpaint_strength,
        }
        mode = "ai"
        is_ai_generated = True
        used_region = prepared.region
    else:
        try:
            result_img = render_demo_composite(store_path, options)
            result_img.save(folder / image_file, format="PNG", optimize=True)
        except Exception as exc:
            logger.exception("Demo rendering failed for project %s", project_id)
            raise HTTPException(status_code=500, detail=f"Demo composite rendering failed: {exc}") from exc

        used_region = resolve_sign_region(options)
        variation_entry = {
            "id": variation_id,
            "file": image_file,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "mode": "demo",
            "is_ai_generated": False,
            "prompt_used": options.prompt.strip() or None,
            "material": options.material,
            "lighting": options.lighting,
            "sign_style": options.sign_style,
            "sign_color": options.sign_color,
            "brand_name": options.brand_name.strip(),
            "text_overlay_applied": bool(options.brand_name.strip()),
            "region": used_region.model_dump(),
        }
        mode = "demo"
        is_ai_generated = False

    metadata.update(
        {
            "status": "ready",
            "mode": mode,
            "is_ai_generated": is_ai_generated,
            "last_error": None,
            "preferred_variation_id": variation_id,
            "brand_name": options.brand_name.strip(),
            "prompt": options.prompt.strip(),
            "sign_color": options.sign_color,
            "material": options.material,
            "lighting": options.lighting,
            "font_style": options.font_style,
            "sign_style": options.sign_style,
            "sign_size": options.sign_size,
            "sign_position": options.sign_position,
            "sign_region": used_region.model_dump(),
        }
    )
    metadata.setdefault("render_history", []).append(variation_entry)
    write_project_metadata(folder, metadata)
    return build_project_response(metadata)
