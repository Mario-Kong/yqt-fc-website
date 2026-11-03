"""Rebuild the repository's raster logo as grouped SVG paths.

Authoring-only dependencies: Pillow and vtracer==0.6.12.
Run from site/: PYTHONPATH=/private/tmp/yqtfc-vector-tools python3 scripts/trace-logo.py
Historical V1 reconstruction only. Outputs go to brand/reference/generated-v1.
Use build-brand-master.py to rebuild the current hand-refined master.
"""
from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET

from PIL import Image
import vtracer

ROOT = Path(__file__).resolve().parents[1]
BLUE, GREEN = "#1d4c9e", "#bbff3a"
palette = [(0, 0, 0), (29, 76, 158), (187, 255, 58)]
source = Image.open(ROOT / "public/media/club-logo.jpg").convert("RGB")
pixels = []
for pixel in source.getdata():
    nearest = min(range(3), key=lambda n: sum((pixel[c] - palette[n][c]) ** 2 for c in range(3)))
    pixels.append((*palette[nearest], 255 if nearest else 0))

def trace(hierarchy):
    xml = vtracer.convert_pixels_to_svg(
        pixels, source.size, colormode="color", hierarchical=hierarchy,
        mode="spline", filter_speckle=8, color_precision=8, layer_difference=1,
        corner_threshold=60, length_threshold=3.5, max_iterations=10,
        splice_threshold=45, path_precision=2,
    )
    result = []
    for path in ET.fromstring(xml):
        color = path.attrib["fill"]
        rgb = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
        nearest = min((1, 2), key=lambda n: sum((rgb[c] - palette[n][c]) ** 2 for c in range(3)))
        transform = re.sub(r"-?\d+(?:\.\d+)?", lambda m: f"{float(m[0]):.2f}".rstrip("0").rstrip(".") if "." in m[0] else m[0], path.attrib["transform"])
        result.append({"d": path.attrib["d"], "transform": transform, "fill": BLUE if nearest == 1 else GREEN})
    return result

def trace_binary(rgba, size, speckle=0):
    xml = vtracer.convert_pixels_to_svg(
        rgba, size, colormode="binary", mode="spline", filter_speckle=speckle,
        corner_threshold=60, length_threshold=3.5, path_precision=2,
    )
    return [{"d": p.attrib["d"], "transform": p.attrib["transform"], "fill": BLUE} for p in ET.fromstring(xml)]

stacked = trace("stacked")
# The tiny original English lettering needs a separate binary trace: the color
# tracer's speckle filter otherwise removes narrow T/L/C strokes at this size.
english_pixels = []
for y in range(525, 547):
    for x in range(465, 614):
        pixel = pixels[y * source.width + x]
        english_pixels.append((0, 0, 0, 255) if pixel[:3] == palette[1] else (255, 255, 255, 255))
english = trace_binary(english_pixels, (149, 22))
for path in english:
    path["transform"] = "translate(465,525) " + path["transform"]
mono_pixels = [(0, 0, 0, 255) if p[:3] == palette[2] else (255, 255, 255, 255) for p in pixels]
mono = trace_binary(mono_pixels, source.size, 1)
# These regions belong to this specific source and pinned tracer output.
assert len(stacked) == 24 and stacked[4]["transform"] == "translate(475,192)"
assert stacked[1]["transform"] == "translate(522,198)"
data = {
    "viewBox": "96 92 560 466",
    "shell": [stacked[0]], "ring": [stacked[1]], "tail": [stacked[2]],
    "wordmark": [p for i, p in enumerate(stacked) if i not in (0, 1, 2, 4) and float(re.findall(r"-?\d+(?:\.\d+)?", p["transform"])[1]) < 525],
    "english": english,
    "star": [stacked[4]],
    "mono": mono,
}
archive = ROOT / "brand/reference/generated-v1"
archive.mkdir(parents=True, exist_ok=True)
(archive / "logo.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
assets = archive / "svg"
assets.mkdir(exist_ok=True)

def paths(items, fill=None):
    return "\n".join(f'<path d="{p["d"]}" transform="{p["transform"]}" fill="{fill or p["fill"]}"/>' for p in items)

def svg(body, viewbox=data["viewBox"], label="一起踢足球训练营"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" role="img" aria-label="{label}">\n{body}\n</svg>\n'

full = "\n".join(f'<g id="{name}">\n{paths(data[name])}\n</g>' for name in ("shell", "tail", "ring", "wordmark", "english", "star"))
(assets / "logo-color.svg").write_text(svg(full))
(assets / "logo-mono.svg").write_text(svg(paths(data["mono"], "currentColor")))
(assets / "logo-white.svg").write_text(svg(paths(data["mono"], "#ffffff")))
symbol = f'<g stroke="{GREEN}" stroke-width="14" stroke-linejoin="round">{paths(data["ring"])}</g>\n{paths(data["star"])}'
(assets / "logo-symbol.svg").write_text(svg(symbol, "350 166 254 252", "一起踢星徽"))
(archive / "favicon.svg").write_text(svg(symbol, "350 166 254 252", "一起踢"))
print("Created grouped vector source, full-color, monochrome, white and compact star SVGs.")
