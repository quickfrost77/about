"""Subset the PDF fonts to Latin + the rupee sign so generated PDFs stay small.

Usage: python3 scripts/subset_fonts.py <dir-with-source-ttfs>
Source TTFs: Inter (400/600/700) and Space Grotesk (700), from Google Fonts
(SIL Open Font License 1.1, see public/fonts/OFL.txt).
"""
import sys, pathlib
from fontTools import subset

src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".")
out = pathlib.Path(__file__).resolve().parent.parent / "public" / "fonts"
out.mkdir(parents=True, exist_ok=True)
FILES = {
    "Inter_400Regular.ttf": "Inter-Regular.ttf",
    "Inter_600SemiBold.ttf": "Inter-SemiBold.ttf",
    "Inter_700Bold.ttf": "Inter-Bold.ttf",
    "SpaceGrotesk_700Bold.ttf": "SpaceGrotesk-Bold.ttf",
}
# Basic Latin, Latin-1, general punctuation (dashes, quotes, bullet), rupee, arrows, check/cross marks
UNICODES = "U+0020-007E,U+00A0-00FF,U+2010-2027,U+2030-203A,U+20B9,U+2190-2193,U+2713,U+2714,U+2715,U+2022,U+00B7,U+2212"
for name, target in FILES.items():
    matches = list(src.rglob(name))
    if not matches:
        sys.exit(f"missing {name} under {src}")
    opts = subset.Options()
    opts.layout_features = ["kern", "liga", "tnum"]
    opts.notdef_outline = True
    opts.name_IDs = ["*"]
    font = subset.load_font(str(matches[0]), opts)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=subset.parse_unicodes(UNICODES))
    sub.subset(font)
    subset.save_font(font, str(out / target), opts)
    print(target, (out / target).stat().st_size, "bytes")
