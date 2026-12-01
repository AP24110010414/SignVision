from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

from schemas.project import RenderOptions
from services.preprocessing import region_to_box, resolve_sign_region


def _load_demo_font(
    size: int, bold: bool = False, style: str = "Sans-serif"
) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    windows_fonts = {
        "Sans-serif": ("arialbd.ttf", "arial.ttf"),
        "Serif": ("timesbd.ttf", "times.ttf"),
        "Condensed": ("arialnb.ttf", "arialn.ttf"),
        "Script": ("georgiab.ttf", "georgiai.ttf"),
    }
    linux_fonts = {
        "Sans-serif": ("DejaVuSans-Bold.ttf", "DejaVuSans.ttf"),
        "Serif": ("DejaVuSerif-Bold.ttf", "DejaVuSerif.ttf"),
        "Condensed": ("DejaVuSansCondensed-Bold.ttf", "DejaVuSansCondensed.ttf"),
        "Script": ("DejaVuSerif-BoldItalic.ttf", "DejaVuSerif-Italic.ttf"),
    }
    font_index = 0 if bold else 1
    pair_win = windows_fonts.get(style, windows_fonts["Sans-serif"])
    pair_lin = linux_fonts.get(style, linux_fonts["Sans-serif"])
    candidates = [
        f"C:/Windows/Fonts/{pair_win[font_index]}",
        f"/usr/share/fonts/truetype/dejavu/{pair_lin[font_index]}",
    ]
    for candidate in candidates:
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def render_demo_composite(store_path: Path, options: RenderOptions) -> Image.Image:
    """
    Explicitly labeled illustrative Pillow composite mockup.
    Never presented as an AI diffusion-generated result.
    """
    with Image.open(store_path) as source:
        image = ImageOps.exif_transpose(source).convert("RGB")

    draw = ImageDraw.Draw(image, "RGBA")
    width, height = image.size
    region = resolve_sign_region(options)
    left, top, right, bottom = region_to_box(region, width, height)

    color = tuple(int(options.sign_color[index : index + 2], 16) for index in (1, 3, 5))
    shadow = (18, 22, 19, 100)
    draw.polygon(
        [(left + 4, top + 5), (right + 5, top + 5), (right + 5, bottom + 6), (left + 4, bottom + 6)],
        fill=shadow,
    )
    draw.polygon(
        [(left, top), (right, top), (right, bottom), (left, bottom)],
        fill=(*color, 245),
        outline=(245, 240, 225, 235),
        width=max(2, width // 500),
    )

    margin = max(8, (right - left) // 24)
    brand = options.brand_name.strip() or "DEMO MOCKUP"
    max_width = max(24, right - left - 2 * margin)
    font_size = max(12, min(height // 18, 72))
    sign_font = _load_demo_font(font_size, bold=True, style=options.font_style)
    while draw.textbbox((0, 0), brand, font=sign_font)[2] > max_width and font_size > 10:
        font_size -= 2
        sign_font = _load_demo_font(font_size, bold=True, style=options.font_style)
    text_box = draw.textbbox((0, 0), brand, font=sign_font)
    text_x = left + (right - left - (text_box[2] - text_box[0])) // 2 - text_box[0]
    text_y = top + (bottom - top - (text_box[3] - text_box[1])) // 2 - text_box[1]
    draw.text((text_x + 1, text_y + 2), brand, font=sign_font, fill=(0, 0, 0, 100))
    draw.text((text_x, text_y), brand, font=sign_font, fill=(250, 246, 232, 255))
    return image
