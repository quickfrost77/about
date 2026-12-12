"""Generates the 1024x1024 app icon: a rose-to-plum gradient, a progress ring
and a five-petal bloom. Drawn at 2x and downsampled for smooth edges.
Run: python3 scripts/make_icon.py  (requires Pillow)"""
import math, os
from PIL import Image, ImageDraw

OUT_SIZE = 1024
S = OUT_SIZE * 2
OUT = os.path.join(os.path.dirname(__file__), "..", "Bloomfast", "Resources", "Assets.xcassets", "AppIcon.appiconset", "AppIcon.png")

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

# Background: rose (top left) to plum (bottom right).
rose, plum = (240, 96, 140), (128, 62, 170)
small = Image.new("RGB", (256, 256))
px = small.load()
for y in range(256):
    for x in range(256):
        px[x, y] = lerp(rose, plum, (x + y) / 510)
img = small.resize((S, S), Image.BICUBIC).convert("RGBA")

c = S / 2

# Progress ring, 72% complete, with rounded caps.
r, w = 0.322 * S, 0.074 * S
box = [c - r, c - r, c + r, c + r]
ring = Image.new("RGBA", (S, S), (0, 0, 0, 0))
rd = ImageDraw.Draw(ring)
rd.ellipse(box, outline=(255, 255, 255, 64), width=int(w))
end = -90 + 360 * 0.72
rd.arc(box, start=-90, end=end, fill=(255, 255, 255, 255), width=int(w))
for ang in (-90, end):
    a = math.radians(ang)
    x, y = c + (r - w / 2) * math.cos(a), c + (r - w / 2) * math.sin(a)
    rd.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=(255, 255, 255, 255))
img.alpha_composite(ring)

# Bloom: five rounded petals around a warm centre.
def petal_layer(angle_deg, length, width, offset, color):
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # Petal pointing up from the centre, then rotated into place.
    pts = []
    for i in range(181):
        t = math.radians(i * 2)
        # Teardrop with a rounded tip: wide near the top, narrow at the base.
        x = math.sin(t) * (0.55 + 0.45 * math.sin(t / 2)) * width / 2
        y = -(1 - math.cos(t)) / 2 * length
        pts.append((c + x, c - offset + y + length * 0.15))
    d.polygon(pts, fill=color)
    return layer.rotate(-angle_deg, center=(c, c), resample=Image.BICUBIC)

petals = Image.new("RGBA", (S, S), (0, 0, 0, 0))
for k in range(5):
    petals.alpha_composite(petal_layer(k * 72, length=0.215 * S, width=0.150 * S, offset=0.015 * S, color=(255, 255, 255, 255)))
img.alpha_composite(petals)

centre = Image.new("RGBA", (S, S), (0, 0, 0, 0))
cd = ImageDraw.Draw(centre)
cr = 0.058 * S
cd.ellipse([c - cr, c - cr, c + cr, c + cr], fill=(253, 186, 84, 255))
cr2 = 0.030 * S
cd.ellipse([c - cr2, c - cr2, c + cr2, c + cr2], fill=(246, 132, 98, 255))
img.alpha_composite(centre)

img.convert("RGB").resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS).save(OUT)
print("wrote", os.path.normpath(OUT))
