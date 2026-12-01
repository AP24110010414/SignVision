from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class SignRegion(BaseModel):
    x: float = Field(default=0.19, ge=0.0, le=0.95)
    y: float = Field(default=0.25, ge=0.0, le=0.95)
    width: float = Field(default=0.62, ge=0.05, le=1.0)
    height: float = Field(default=0.18, ge=0.04, le=1.0)
    mode: Literal["auto", "manual"] = "auto"


class RenderOptions(BaseModel):
    prompt: str = Field(default="", max_length=600)
    brand_name: str = Field(default="", max_length=80)
    sign_color: str = Field(default="#173c35", pattern=r"^#[0-9a-fA-F]{6}$")
    material: str = Field(default="Matte painted", max_length=60)
    lighting: str = Field(default="Daylight", max_length=40)
    font_style: str = Field(default="Sans-serif", max_length=40)
    sign_style: str = Field(default="Modern architectural", max_length=60)
    sign_size: Literal["Compact", "Standard", "Large"] = "Standard"
    sign_position: Literal["Upper facade", "Center facade", "Lower facade"] = "Center facade"
    sign_region: SignRegion | None = None
    generation_mode: Literal["ai", "demo"] = "ai"
    num_inference_steps: int = Field(default=28, ge=12, le=50)
    guidance_scale: float = Field(default=7.5, ge=2.0, le=15.0)
    controlnet_conditioning_scale: float = Field(default=0.85, ge=0.2, le=1.5)
    inpaint_strength: float = Field(default=0.92, ge=0.35, le=1.0)
    seed: int | None = Field(default=None, ge=0, le=2147483647)
    apply_text_overlay: bool = False


class VariationOut(BaseModel):
    id: str
    created_at: str
    mode: Literal["ai", "demo"]
    is_ai_generated: bool = False
    image_url: str
    prompt_used: str | None = None
    seed: int | None = None
    inference_time_ms: int | None = None
    model_id: str | None = None
    controlnet_id: str | None = None
    material: str | None = None
    lighting: str | None = None
    sign_style: str | None = None
    sign_color: str | None = None
    brand_name: str | None = None
    text_overlay_applied: bool = False
    region: SignRegion | None = None
    steps: int | None = None
    guidance_scale: float | None = None
    controlnet_scale: float | None = None
    inpaint_strength: float | None = None


class ProjectOut(BaseModel):
    id: str
    name: str
    created_at: str
    status: str
    mode: Literal["ai", "demo"] | None = None
    is_ai_generated: bool = False
    store_file: str
    sketch_file: str
    store_url: str
    sketch_url: str
    render_url: str | None = None
    preferred_variation_id: str | None = None
    brand_name: str = ""
    prompt: str = ""
    sign_color: str = "#173c35"
    material: str = "Matte painted"
    lighting: str = "Daylight"
    font_style: str = "Sans-serif"
    sign_style: str = "Modern architectural"
    sign_size: str = "Standard"
    sign_position: str = "Center facade"
    sign_region: SignRegion | None = None
    last_error: str | None = None
    variations: list[VariationOut] = Field(default_factory=list)
