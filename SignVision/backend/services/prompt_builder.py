from __future__ import annotations

import colorsys

from schemas.project import RenderOptions


def describe_hex_color(hex_color: str) -> str:
    cleaned = hex_color.lstrip("#")
    r, g, b = (int(cleaned[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    hue_deg = h * 360.0

    if s < 0.12:
        if l < 0.22:
            return f"deep charcoal black ({hex_color})"
        if l < 0.45:
            return f"slate grey ({hex_color})"
        if l < 0.78:
            return f"warm stone grey ({hex_color})"
        return f"crisp off-white ({hex_color})"

    if l < 0.28:
        tone = "deep dark"
    elif l > 0.72:
        tone = "soft light"
    else:
        tone = "rich"

    if hue_deg < 18 or hue_deg >= 340:
        hue_name = "terracotta crimson" if s < 0.65 else "red"
    elif hue_deg < 42:
        hue_name = "burnt terracotta orange"
    elif hue_deg < 65:
        hue_name = "warm gold ochre"
    elif hue_deg < 160:
        hue_name = "forest green"
    elif hue_deg < 200:
        hue_name = "teal"
    elif hue_deg < 255:
        hue_name = "navy blue"
    elif hue_deg < 295:
        hue_name = "indigo plum"
    else:
        hue_name = "burgundy rose"

    return f"{tone} {hue_name} ({hex_color})"


def build_generation_prompts(options: RenderOptions) -> tuple[str, str]:
    color_desc = describe_hex_color(options.sign_color)

    lighting_phrases = {
        "Daylight": "natural daytime sunlight, soft realistic facade shadows, authentic exterior ambient light",
        "Night": "evening dusk storefront lighting, warm illuminated signage glow, subtle architectural ambient night lighting",
        "Golden hour": "warm golden hour sunlight, soft directional shadows across the facade",
        "Overcast": "soft diffused overcast daylight, even realistic exterior shadows",
    }
    lighting_cue = lighting_phrases.get(options.lighting, f"{options.lighting} exterior architectural lighting")

    material_phrases = {
        "Matte painted": "matte powder-coated aluminum signboard panel with subtle surface texture",
        "Brushed metal": "brushed anodized architectural metal fascia sign with realistic metallic sheen",
        "Natural wood": "precision-milled natural timber signboard with subtle wood grain and clean mounting hardware",
        "Illuminated acrylic": "sleek backlit architectural acrylic light-box sign with crisp dimensional lettering",
        "Neon & glass": "glass-backed architectural signage with warm recessed neon tube accents",
        "3D raised acrylic": "dimensional 3D raised acrylic lettering mounted cleanly onto an architectural fascia panel",
    }
    material_cue = material_phrases.get(options.material, f"{options.material} storefront signboard")

    user_desc = options.prompt.strip()
    brand_hint = (
        f'featuring clean {options.font_style.lower()} lettering reading "{options.brand_name.strip()}", '
        if options.brand_name.strip()
        else ""
    )

    prompt_parts = [
        "photorealistic architectural storefront photograph",
        f"a physically mounted {options.sign_style.lower()} commercial storefront signboard",
        material_cue,
        f"finished in {color_desc}",
        brand_hint.rstrip(", ") if brand_hint else "",
        user_desc,
        lighting_cue,
        "matching building perspective and camera angle, flush structural mounting, realistic shadows, sharp architectural detail, high resolution DSLR photograph",
    ]
    positive_prompt = ", ".join(part for part in prompt_parts if part)

    negative_prompt = (
        "blurry, out of focus, distorted perspective, warped signboard, crooked text, gibberish artifacts, "
        "floating disconnected sign, extra duplicate signs, altered windows, altered doors, deformed building, "
        "cartoon, 3d render look, flat pasted sticker, collage, watermark, low quality, jpeg artifacts"
    )
    return positive_prompt, negative_prompt
