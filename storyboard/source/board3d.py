import re, textwrap, ast, sys
from PIL import Image, ImageDraw, ImageFont
src = open('/tmp/claude-0/s/657606439039/scratchpad/storyboard/board.py').read()
rows = re.findall(r"\(p\d+, '([^']*)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\)", src)
rows = [(a, b.replace("\\'", "'"), c.replace("\\'", "'")) for a, b, c in rows]
assert len(rows) == 15, len(rows)
FD = '/usr/share/fonts/truetype/dejavu/'
def F(s, bold=True): return ImageFont.truetype(FD + ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'), s)
INK, BLUE = (25, 25, 30), (30, 80, 170)
times = ['0.60', '1.60', '2.60', '3.60', '4.60', '5.60', '6.60', '7.60', '8.60', '9.60', '10.60', '11.60', '12.60', '13.60', '14.90']
PW, PH = 405, 720
def card(i):
    tc, act, audio = rows[i]
    img = Image.open(f'/tmp/claude-0/s/657606439039/scratchpad/ep1_v2/kf/t_{times[i]}.png').convert('RGB').resize((PW, PH), Image.LANCZOS)
    c = Image.new('RGB', (PW + 30, PH + 330), (255, 255, 255)); d = ImageDraw.Draw(c)
    d.text((15, 14), f'SHOT {i + 1}', font=F(30), fill=INK)
    d.text((PW + 15 - F(22, False).getlength(tc), 20), tc, font=F(22, False), fill=(110, 110, 110))
    c.paste(img, (15, 60)); d.rectangle([15, 60, 15 + PW - 1, 60 + PH - 1], outline=INK, width=2)
    y = PH + 76
    for line in textwrap.wrap(act, 36): d.text((15, y), line, font=F(20, False), fill=INK); y += 27
    y += 8
    for line in textwrap.wrap(audio, 38): d.text((15, y), line, font=F(18, False), fill=BLUE); y += 25
    return c
cards = [card(i) for i in range(15)]
cw, ch = cards[0].size
for sheet, idx in enumerate([range(0, 8), range(8, 15)]):
    idx = list(idx); cols = 4; nr = (len(idx) + cols - 1) // cols
    S = Image.new('RGB', (cols * cw + 40, nr * ch + 140), (255, 255, 255)); sd = ImageDraw.Draw(S)
    sd.text((20, 20), f'DHARMA YUDDHA · EP 1 "The Game of Dice" · 3D storyboard ({sheet + 1}/2)', font=F(44), fill=INK)
    sd.text((20, 80), '9:16 · ~55 s · 15 shots · real 3D key frames from the render engine (one still per shot)', font=F(26, False), fill=(110, 110, 110))
    for k, i in enumerate(idx): S.paste(cards[i], (20 + (k % cols) * cw, 130 + (k // cols) * ch))
    S.save(f'/home/user/about/storyboard/ep1-3d-storyboard-{sheet + 1}.png', optimize=True)
print('ok', S.size)
