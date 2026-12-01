from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

from schemas.project import RenderOptions, SignRegion


@dataclass
class PreparedDiffusionInputs:
    work_width: int
    work_height: int
    region: SignRegion
    region_box_work: tuple[int, int, int, int]
    init_image_png: bytes
    mask_image_png: bytes
    control_image_png: bytes
    mask_work_pil: Image.Image
    original_storefront: Image.Image


def _round_to_8(value: int) -> int:
    return max(256, int(round(value / 8.0) * 8))


def compute_working_size(width: int, height: int) -> tuple[int, int]:
    """Compute aspect-preserving dimensions divisible by 8 suitable for SD 1.5 on T4 GPU."""
    aspect = width / max(1, height)
    if aspect >= 1.0:
        target_w = 768
        target_h = int(round(target_w / aspect))
        if target_h < 512:
            target_h = 512
            target_w = min(1024, int(round(target_h * aspect)))
    else:
        target_h = 768
        target_w = int(round(target_h * aspect))
        if target_w < 512:
            target_w = 512
            target_h = min(1024, int(round(target_w / aspect)))

    return min(1024, _round_to_8(target_w)), min(1024, _round_to_8(target_h))


def resolve_sign_region(options: RenderOptions) -> SignRegion:
    if options.sign_region is not None and options.sign_region.mode == "manual":
        x = max(0.0, min(0.92, options.sign_region.x))
        y = max(0.0, min(0.92, options.sign_region.y))
        w = max(0.08, min(1.0 - x, options.sign_region.width))
        h = max(0.06, min(1.0 - y, options.sign_region.height))
        return SignRegion(x=round(x, 4), y=round(y, 4), width=round(w, 4), height=round(h, 4), mode="manual")

    scale = {"Compact": 0.78, "Standard": 1.0, "Large": 1.18}[options.sign_size]
    norm_w = min(0.86, 0.58 * scale)
    norm_h = min(0.30, 0.16 * scale)
    center_y = {"Upper facade": 0.24, "Center facade": 0.33, "Lower facade": 0.42}[options.sign_position]

    x = max(0.04, 0.5 - norm_w / 2.0)
    y = max(0.04, min(0.92 - norm_h, center_y - norm_h / 2.0))
    return SignRegion(
        x=round(x, 4),
        y=round(y, 4),
        width=round(norm_w, 4),
        height=round(norm_h, 4),
        mode="auto",
    )


def region_to_box(region: SignRegion, width: int, height: int) -> tuple[int, int, int, int]:
    x1 = max(0, min(width - 48, int(round(region.x * width))))
    y1 = max(0, min(height - 32, int(round(region.y * height))))
    x2 = max(x1 + 48, min(width, int(round((region.x + region.width) * width))))
    y2 = max(y1 + 32, min(height, int(round((region.y + region.height) * height))))
    return (x1, y1, x2, y2)


def suggest_sign_region(storefront_path: Path) -> SignRegion:
    """Lightweight Pillow fascia detector looking for the strongest horizontal structural band."""
    with Image.open(storefront_path) as raw:
        rgb = ImageOps.exif_transpose(raw).convert("RGB")
    thumb_w, thumb_h = 160, 120
    gray = rgb.resize((thumb_w, thumb_h), Image.Resampling.BILINEAR).convert("L")
    edges = gray.filter(ImageFilter.FIND_EDGES)
    pixels = list(edges.getdata())

    row_scores: list[float] = []
    for row in range(thumb_h):
        start = row * thumb_w + int(thumb_w * 0.12)
        end = row * thumb_w + int(thumb_w * 0.88)
        row_scores.append(sum(pixels[start:end]) / max(1, end - start))

    # Search upper-middle facade rows (14% to 52% of image height)
    min_row = max(4, int(thumb_h * 0.14))
    max_row = min(thumb_h - 16, int(thumb_h * 0.52))
    band_h = max(12, int(thumb_h * 0.17))

    best_y = int(thumb_h * 0.24)
    best_score = -1.0
    for y0 in range(min_row, max(min_row + 1, max_row - band_h + 1)):
        top_edge = row_scores[y0]
        bottom_edge = row_scores[min(thumb_h - 1, y0 + band_h)]
        interior_mean = sum(row_scores[y0 + 2 : y0 + band_h - 2]) / max(1, band_h - 4)
        # Prefer regions bordered by strong horizontal fascia lines with relatively clean interior
        score = (top_edge + bottom_edge) - 0.35 * interior_mean
        if score > best_score:
            best_score = score
            best_y = y0

    norm_y = max(0.08, min(0.65, best_y / thumb_h))
    return SignRegion(x=0.16, y=round(norm_y, 4), width=0.68, height=0.17, mode="auto")


def flatten_to_white_rgb(image: Image.Image) -> Image.Image:
    image = ImageOps.exif_transpose(image)
    if image.mode in {"RGBA", "LA"} or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        background = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
        return Image.alpha_composite(background, rgba).convert("RGB")
    return image.convert("RGB")


def build_scribble_conditioning(
    sketch_path: Path,
    canvas_size: tuple[int, int],
    region_box: tuple[int, int, int, int],
) -> Image.Image:
    """
    Convert an arbitrary sketch/logo upload into a white-on-black ControlNet Scribble image
    aligned precisely inside the storefront's target signage region.
    """
    with Image.open(sketch_path) as raw_sketch:
        sketch_rgb = flatten_to_white_rgb(raw_sketch)

    gray = sketch_rgb.convert("L")
    w, h = gray.size
    # Sample border pixels to determine whether background is light (paper/white) or dark
    border_samples: list[int] = []
    step_x = max(1, w // 24)
    step_y = max(1, h // 24)
    for x in range(0, w, step_x):
        border_samples.append(gray.getpixel((x, 0)))
        border_samples.append(gray.getpixel((x, h - 1)))
    for y in range(0, h, step_y):
        border_samples.append(gray.getpixel((0, y)))
        border_samples.append(gray.getpixel((w - 1, y)))
    mean_border = sum(border_samples) / max(1, len(border_samples))

    if mean_border > 127:
        scribble = ImageOps.invert(gray)
    else:
        scribble = gray

    scribble = ImageOps.autocontrast(scribble, cutoff=1)
    # Remove faint paper grain below threshold 38 and boost strokes
    scribble = scribble.point(lambda p: 0 if p < 38 else min(255, int((p - 38) * 255 / 217)))

    # If >45% of the cropped image is solid white (e.g. a filled vector logo), extract edges too
    hist = scribble.histogram()
    bright_ratio = sum(hist[128:]) / max(1, w * h)
    if bright_ratio > 0.45:
        edges = gray.filter(ImageFilter.FIND_EDGES)
        edges = ImageOps.autocontrast(edges, cutoff=1)
        edges = edges.point(lambda p: 0 if p < 32 else min(255, int(p * 1.4)))
        scribble = edges

    bbox = scribble.getbbox()
    if bbox:
        pad_x = max(4, int((bbox[2] - bbox[0]) * 0.04))
        pad_y = max(4, int((bbox[3] - bbox[1]) * 0.04))
        crop_box = (
            max(0, bbox[0] - pad_x),
            max(0, bbox[1] - pad_y),
            min(w, bbox[2] + pad_x),
            min(h, bbox[3] + pad_y),
        )
        scribble = scribble.crop(crop_box)

    x1, y1, x2, y2 = region_box
    box_w = max(32, x2 - x1)
    box_h = max(24, y2 - y1)
    inner_margin_x = max(4, int(box_w * 0.05))
    inner_margin_y = max(4, int(box_h * 0.06))
    target_w = max(24, box_w - 2 * inner_margin_x)
    target_h = max(18, box_h - 2 * inner_margin_y)

    fitted = ImageOps.contain(scribble, (target_w, target_h), method=Image.Resampling.LANCZOS)
    # Lightly thicken thin pencil lines on downscaled sketches so ControlNet perceives them clearly
    fitted = fitted.filter(ImageFilter.MaxFilter(size=3))

    canvas = Image.new("L", canvas_size, 0)
    paste_x = x1 + (box_w - fitted.width) // 2
    paste_y = y1 + (box_h - fitted.height) // 2
    canvas.paste(fitted, (paste_x, paste_y))
    return canvas.convert("RGB")


def build_inpainting_mask(canvas_size: tuple[int, int], region_box: tuple[int, int, int, int]) -> Image.Image:
    mask = Image.new("L", canvas_size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rectangle(region_box, fill=255)
    # Soft feather helps the generated signboard blend naturally into surrounding brick/wall texture
    return mask.filter(ImageFilter.GaussianBlur(radius=3))


def _to_png_bytes(image: Image.Image) -> bytes:
    buf = io.BytesIO()
    image.save(buf, format="PNG")
    return buf.getvalue()


def prepare_diffusion_inputs(
    store_path: Path,
    sketch_path: Path,
    options: RenderOptions,
) -> PreparedDiffusionInputs:
    with Image.open(store_path) as raw_store:
        orig_store = ImageOps.exif_transpose(raw_store).convert("RGB")

    work_w, work_h = compute_working_size(orig_store.width, orig_store.height)
    work_store = orig_store.resize((work_w, work_h), Image.Resampling.LANCZOS)

    region = resolve_sign_region(options)
    region_box = region_to_box(region, work_w, work_h)

    mask_pil = build_inpainting_mask((work_w, work_h), region_box)
    control_pil = build_scribble_conditioning(sketch_path, (work_w, work_h), region_box)

    return PreparedDiffusionInputs(
        work_width=work_w,
        work_height=work_h,
        region=region,
        region_box_work=region_box,
        init_image_png=_to_png_bytes(work_store),
        mask_image_png=_to_png_bytes(mask_pil),
        control_image_png=_to_png_bytes(control_pil),
        mask_work_pil=mask_pil,
        original_storefront=orig_store,
    )


def composite_inpaint_result(
    prepared: PreparedDiffusionInputs,
    generated_bytes: bytes,
) -> Image.Image:
    """
    Composite the Colab-generated signage region back onto the original full-resolution
    storefront photograph so architecture outside the mask remains 100% untouched.
    """
    with Image.open(io.BytesIO(generated_bytes)) as raw_gen:
        gen_rgb = raw_gen.convert("RGB")

    orig = prepared.original_storefront
    if gen_rgb.size != orig.size:
        gen_full = gen_rgb.resize(orig.size, Image.Resampling.LANCZOS)
    else:
        gen_full = gen_rgb

    mask_full = prepared.mask_work_pil.resize(orig.size, Image.Resampling.BILINEAR)
    return Image.composite(gen_full, orig, mask_full)


def _load_font(size: int, style: str = "Sans-serif") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    windows_fonts = {
        "Sans-serif": "arialbd.ttf",
        "Serif": "timesbd.ttf",
        "Condensed": "arialnb.ttf",
        "Script": "georgiai.ttf",
    }
    linux_fonts = {
        "Sans-serif": "DejaVuSans-Bold.ttf",
        "Serif": "DejaVuSerif-Bold.ttf",
        "Condensed": "DejaVuSansCondensed-Bold.ttf",
        "Script": "DejaVuSerif-Italic.ttf",
    }
    candidates = [
        f"C:/Windows/Fonts/{windows_fonts.get(style, 'arialbd.ttf')}",
        f"/usr/share/fonts/truetype/dejavu/{linux_fonts.get(style, 'DejaVuSans-Bold.ttf')}",
    ]
    for candidate in candidates:
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def apply_brand_text_overlay(
    image: Image.Image,
    region: SignRegion,
    brand_name: str,
    sign_color: str,
    font_style: str,
) -> Image.Image:
    text = brand_name.strip()
    if not text:
        return image

    result = image.convert("RGBA")
    draw = ImageDraw.Draw(result, "RGBA")
    box = region_to_box(region, result.width, result.height)
    left, top, right, bottom = box
    box_w = max(40, right - left)
    box_h = max(24, bottom - top)

    # Choose crisp light or dark ink based on perceived luminance of chosen sign color
    cleaned = sign_color.lstrip("#")
    r, g, b = (int(cleaned[i : i + 2], 16) for i in (0, 2, 4))
    luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
    text_fill = (248, 245, 236, 242) if luminance < 145 else (26, 30, 28, 242)
    shadow_fill = (0, 0, 0, 110) if luminance < 145 else (255, 255, 255, 90)

    margin_x = max(12, int(box_w * 0.10))
    max_text_w = max(24, box_w - 2 * margin_x)
    font_size = max(14, min(int(box_h * 0.44), 96))
    font_obj = _load_font(font_size, style=font_style)
    while draw.textbbox((0, 0), text, font=font_obj)[2] > max_text_w and font_size > 11:
        font_size -= 2
        font_obj = _load_font(font_size, style=font_style)

    tb = draw.textbbox((0, 0), text, font=font_obj)
    text_x = left + (box_w - (tb[2] - tb[0])) // 2 - tb[0]
    text_y = top + (box_h - (tb[3] - tb[1])) // 2 - tb[1]
    draw.text((text_x + 1, text_y + 2), text, font=font_obj, fill=shadow_fill)
    draw.text((text_x, text_y), text, font=font_obj, fill=text_fill)
    return result.convert("RGB")
