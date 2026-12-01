from __future__ import annotations

import io
import re
import warnings
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png"}
MIN_IMAGE_DIMENSION = 128


async def validate_image_upload(upload: UploadFile, label: str = "image") -> tuple[bytes, str, tuple[int, int]]:
    extension = Path(upload.filename or "").suffix.lower()
    if extension not in {".jpg", ".jpeg", ".png"} or (
        upload.content_type and upload.content_type not in {"image/jpeg", "image/png", "image/jpg"}
    ):
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported format for {label}. Only JPG and PNG uploads are supported.",
        )

    content = await upload.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail=f"The uploaded {label} file is empty.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"The {label} file exceeds the 10 MB limit.",
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(content)) as image:
                if image.format not in ALLOWED_FORMATS:
                    raise HTTPException(
                        status_code=415,
                        detail=f"Unsupported image data for {label}. Only JPG and PNG are allowed.",
                    )
                image_format = image.format
                size = image.size
                image.verify()
    except HTTPException:
        raise
    except (OSError, Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise HTTPException(
            status_code=400,
            detail=f"The uploaded {label} file is corrupted or not a valid image.",
        ) from exc

    if size[0] < MIN_IMAGE_DIMENSION or size[1] < MIN_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=422,
            detail=f"The {label} image is too small ({size[0]}x{size[1]}). Minimum dimension is {MIN_IMAGE_DIMENSION}px.",
        )

    return content, ALLOWED_FORMATS[image_format], size


def validate_project_id(project_id: str) -> str:
    if not re.fullmatch(r"[a-f0-9]{32}", project_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    return project_id


def validate_variation_id(variation_id: str) -> str:
    if not re.fullmatch(r"[a-f0-9]{32}", variation_id):
        raise HTTPException(status_code=404, detail="Render variation not found.")
    return variation_id
