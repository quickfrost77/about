"""Turns raw simulator screenshots into App Store images: a caption on the brand
gradient above a rounded phone frame. Output is 1320x2868 (6.9" iPhone), the size
App Store Connect requires; it scales them down for smaller iPhones itself.

Usage: python3 scripts/frame_screenshots.py <raw-dir> <out-dir>   (requires Pillow)
Writes <out-dir>/en-US/01.png ... and <out-dir>/de-DE/01.png ... in upload order.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1320, 2868
ROSE, PLUM = (240, 96, 140), (128, 62, 170)
FONT = os.path.join(os.path.dirname(__file__), "fonts", "Inter-Bold.otf")

# (raw file name without "de-" prefix, English caption, German caption), in App Store order.
SHOTS = [
    ("01-welcome", "Intermittent fasting, made for women", "Intervallfasten, gemacht für Frauen"),
    ("02-today-suggestion", "Gentler fasts on harder days", "Sanfter fasten an schwereren Tagen"),
    ("03-life-stage", "For your cycle, perimenopause or menopause", "Für Zyklus, Perimenopause und Wechseljahre"),
    ("04-timer", "A timer that keeps you going", "Ein Timer, der dich motiviert"),
    ("07-progress", "See your progress add up", "Sieh deine Fortschritte wachsen"),
    ("08-learn", "Understand your cycle", "Versteh deinen Zyklus"),
    ("05-plan", "A plan made for you", "Ein Plan nur für dich"),
    ("10-profile", "No account. No ads. Your data stays yours.", "Kein Konto. Keine Werbung. Deine Daten bleiben bei dir."),
]


def background():
    small = Image.new("RGB", (64, 140))
    px = small.load()
    for y in range(140):
        for x in range(64):
            t = (y / 139) * 0.85 + (x / 63) * 0.15
            px[x, y] = tuple(int(ROSE[i] + (PLUM[i] - ROSE[i]) * t) for i in range(3))
    return small.resize((W, H), Image.BICUBIC)


def wrap(draw, text, font, max_width):
    """Fewest lines that fit, with line lengths as even as possible (no lone last word)."""
    from itertools import combinations
    words = text.split()
    for count in range(1, len(words) + 1):
        best = None
        for cuts in combinations(range(1, len(words)), count - 1):
            bounds = (0, *cuts, len(words))
            lines = [" ".join(words[a:b]) for a, b in zip(bounds, bounds[1:])]
            widest = max(draw.textlength(line, font=font) for line in lines)
            if widest <= max_width and (best is None or widest < best[0]):
                best = (widest, lines)
        if best:
            return best[1]
    return words


def frame(raw_path, caption, out_path):
    img = background()
    draw = ImageDraw.Draw(img)

    # Caption: as large as fits in three lines.
    size = 104
    while True:
        font = ImageFont.truetype(FONT, size)
        lines = wrap(draw, caption, font, W - 160)
        if len(lines) <= 3 or size <= 64:
            break
        size -= 6
    line_height = int(size * 1.18)
    top = 190
    for i, line in enumerate(lines):
        draw.text((W / 2, top + i * line_height), line, font=font, fill="white", anchor="ma")

    # Phone: screenshot with rounded corners inside a dark bezel, with a soft shadow.
    shot = Image.open(raw_path).convert("RGB")
    sw = 1010
    sh = int(sw * shot.height / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    bezel, radius = 22, 96
    pw, ph = sw + 2 * bezel, sh + 2 * bezel
    x = (W - pw) // 2
    y = max(top + len(lines) * line_height + 90, 560)

    shadow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(shadow).rounded_rectangle([x, y + 24, x + pw, y + ph + 24], radius + bezel, fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(36))
    img.paste((40, 10, 60), (0, 0), shadow)

    ImageDraw.Draw(img).rounded_rectangle([x, y, x + pw, y + ph], radius + bezel, fill=(18, 18, 20))
    mask = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw, sh], radius, fill=255)
    img.paste(shot, (x + bezel, y + bezel), mask)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.save(out_path, optimize=True)


def main(raw_dir, out_dir):
    made = 0
    for index, (name, en, de) in enumerate(SHOTS, start=1):
        for locale, prefix, caption in (("en-US", "", en), ("de-DE", "de-", de)):
            raw = os.path.join(raw_dir, f"{prefix}{name}.png")
            if not os.path.exists(raw):
                print(f"missing {raw}, skipped")
                continue
            frame(raw, caption, os.path.join(out_dir, locale, f"{index:02d}.png"))
            made += 1
    print(f"wrote {made} App Store screenshots to {out_dir}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
