"""Generates the 1024x1024 app icon: a warm gradient with a progress ring and flame.
Run: python3 scripts/make_icon.py  (requires Pillow)"""
import math, os
from PIL import Image, ImageDraw, ImageFilter

S = 1024
OUT = os.path.join(os.path.dirname(__file__), "..", "Bloomfast", "Resources", "Assets.xcassets", "AppIcon.appiconset", "AppIcon.png")

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

top, bottom = (250, 115, 74), (237, 59, 120)
img = Image.new("RGB", (S, S))
px = img.load()
for y in range(S):
    for x in range(S):
        px[x, y] = lerp(top, bottom, (x + y) / (2 * S))

d = ImageDraw.Draw(img)
c, r, w = S / 2, 330, 78
box = [c - r, c - r, c + r, c + r]
ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
rd = ImageDraw.Draw(ring)
rd.ellipse(box, outline=(255, 255, 255, 70), width=w)
rd.arc(box, start=-90, end=-90 + 360 * 0.72, fill=(255, 255, 255, 255), width=w)
# rounded caps
for ang in (-90, -90 + 360 * 0.72):
    a = math.radians(ang)
    px_, py_ = c + (r - w / 2) * math.cos(a), c + (r - w / 2) * math.sin(a)
    rd.ellipse([px_ - w / 2, py_ - w / 2, px_ + w / 2, py_ + w / 2], fill=(255, 255, 255, 255))
img.paste(ring, (0, 0), ring)

# flame: two stacked teardrops
flame = Image.new("RGBA", (S, S), (0, 0, 0, 0))
fd = ImageDraw.Draw(flame)
def drop(cx, base, width, height, color, m=1.6):
    """Teardrop pointed at the top: x = sin(t)*sin(t/2)^m, y = cos(t)."""
    pts = []
    for i in range(361):
        t = math.radians(i)
        x = math.sin(t) * math.sin(t / 2) ** m
        y = math.cos(t)
        pts.append((cx + x * width, base - (y + 1) / 2 * height))
    fd.polygon(pts, fill=color)
drop(c, c + 190, 210, 420, (255, 255, 255, 255))
drop(c, c + 175, 100, 210, (243, 92, 102, 255))
img.paste(flame, (0, 0), flame)
img.save(OUT)
print("wrote", os.path.normpath(OUT))
