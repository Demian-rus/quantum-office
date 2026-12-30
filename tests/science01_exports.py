"""Verify the actual Studio downloads made by science01_browser.cjs."""
from math import cos, sin, radians, dist
from pathlib import Path
import xml.etree.ElementTree as ET
import re

from PIL import Image
from pdfminer.high_level import extract_pages
from pdfminer.layout import LTLine

out = Path("evidence/science-01")
svg = ET.parse(out / "supports.svg").getroot()
png = Image.open(out / "supports.png").convert("RGB")
assert png.size == (1040, 640)
lines = []
for group in svg:
    transform = group.get("transform")
    for line in group:
        assert line.get("stroke") == "#222222"
        pts = [(float(line.get("x"+n)), float(line.get("y"+n))) for n in ("1", "2")]
        if transform:
            a, cx, cy = map(float, re.fullmatch(r"rotate\(([^ ]+) ([^ ]+) ([^)]+)\)", transform).groups())
            c, s = cos(radians(a)), sin(radians(a))
            pts = [(cx+c*(x-cx)-s*(y-cy), cy+s*(x-cx)+c*(y-cy)) for x,y in pts]
        lines.append(pts)
        # PNG is twice the SVG's logical size. Sample the interior of each
        # segment, allowing raster coverage at its subpixel centre.
        px, py = [round(a+b) for a,b in zip(*pts)]
        patch = png.crop((px-1,py-1,px+2,py+2))
        assert min(max(patch.getpixel((x,y))) for x in range(3) for y in range(3)) <= 45, pts

pages = list(extract_pages(out / "school.pdf"))
assert all(abs(p.width-595)<1 and abs(p.height-842)<1 for p in pages)
strokes = [o for o in pages[0] if isinstance(o, LTLine) and o.stroke]
base = strokes[0]
scale = base.width / (lines[0][1][0]-lines[0][0][0])
ox, oy = base.x0-lines[0][0][0]*scale, base.y0+lines[0][0][1]*scale
for pts in lines:
    ends = [(ox+x*scale, oy-y*scale) for x,y in pts]
    box = tuple(f(p[i] for p in ends) for f in (min,max) for i in (0,1))
    candidates = [s for s in strokes if dist(s.bbox,box)<.3]
    assert any(all(abs(c-34/255)<.001 for c in s.stroking_color) for s in candidates), box
assert len(svg)==4 and len(lines)==40
print(f"PASS all {len(lines)} base and hatch segments in SVG, PNG and vector PDF; {len(pages)} A4 page(s)")
