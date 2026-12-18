import textwrap
from PIL import Image, ImageDraw, ImageFont
rows = [
 ('0:00–0:04', 'Smiling man holds a small injector pen up high; sparkles; "MILLIONS" card.', 'VO: "This tiny pen made millions of people lose weight."  CAP: This tiny pen'),
 ('0:04–0:07', 'Toy blocks A-B-C and a big "5" block; the pen lies in front.', 'VO: "Here\'s how Ozempic works — like you\'re five."  CAP: like you\'re 5'),
 ('0:07–0:12', 'Man eats from a plate; his stomach shows through his shirt; smiley messengers float up to a brain bubble.', 'VO: "When you eat, your tummy sends a little messenger to your brain."  CAP: a messenger'),
 ('0:12–0:15', 'Big brain on purple; the messenger points at a green FULL! sign.', 'VO: "It says: I\'m full! You can stop eating."  CAP: I\'m full!'),
 ('0:15–0:19', 'The messenger fades into sparkles under a "2 min" stopwatch.', 'VO: "But your body\'s own messenger is gone in a few minutes."  CAP: gone in minutes'),
 ('0:19–0:24', 'A gold-helmet messenger (the Ozempic copy) beside the pen and a 7-day calendar, all ticked.', 'VO: "Ozempic is a copy of that messenger — and it lasts a whole week."  CAP: lasts a week'),
 ('0:24–0:29', 'Big stomach full of food; a turtle crawls out of the exit; SLOW sign.', 'VO: "So your brain feels full longer, and your tummy empties slowly."  CAP: empties slowly'),
 ('0:29–0:35', 'Blood vessel with red cells and sugar cubes; a golden key unlocks a cell door so sugar goes in.', 'VO: "It also helps clean sugar out of your blood — that\'s why it was first made for diabetes."  CAP: less sugar'),
 ('0:35–0:38', 'Man on a bathroom scale, arms up; big green down-arrow card.', 'VO: "So people eat less… and the weight comes off."  CAP: eat less'),
 ('0:38–0:42', 'Same man, green face, hand over mouth, swirls above head.', 'VO: "But it can make you feel sick — nausea and tummy trouble."  CAP: nausea'),
 ('0:42–0:46', 'Shocked man; graph behind: weight goes down "on it", climbs back after "stopped".', 'VO: "And if you stop, most of the weight can come back."  CAP: weight comes back'),
 ('0:46–0:50', 'Pharmacy shelf of colourful generic pens; "₹↓" price tag and "2026" badge.', 'VO: "In India, cheaper copies went on sale in 2026."  CAP: cheaper copies'),
 ('0:50–0:55', 'Doctor in a white coat raises a finger; the man listens; "Medicine, not a shortcut" card.', 'VO: "It\'s a medicine, not a shortcut. Only take it with a doctor."  CAP: ask a doctor'),
]
FD = '/usr/share/fonts/truetype/dejavu/'
def F(s, bold=True): return ImageFont.truetype(FD + ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'), s)
INK, BLUE = (25, 25, 30), (30, 80, 170)
times = [f'{i + 0.6:.2f}' for i in range(13)]
PW, PH = 405, 720
def card(i):
    tc, act, audio = rows[i]
    img = Image.open(f'/tmp/claude-0/s/657606439039/scratchpad/ep1_v2/flat/shot{i + 1}.png').convert('RGB').resize((PW, PH), Image.LANCZOS)
    c = Image.new('RGB', (PW + 30, PH + 330), (255, 255, 255)); d = ImageDraw.Draw(c)
    d.text((15, 14), f'SHOT {i + 1}', font=F(30), fill=INK)
    d.text((PW + 15 - F(22, False).getlength(tc), 20), tc, font=F(22, False), fill=(110, 110, 110))
    c.paste(img, (15, 60)); d.rectangle([15, 60, 15 + PW - 1, 60 + PH - 1], outline=INK, width=2)
    y = PH + 76
    for line in textwrap.wrap(act, 36): d.text((15, y), line, font=F(20, False), fill=INK); y += 27
    y += 8
    for line in textwrap.wrap(audio, 38): d.text((15, y), line, font=F(18, False), fill=BLUE); y += 25
    return c
cards = [card(i) for i in range(13)]
cw, ch = cards[0].size
for sheet, idx in enumerate([range(0, 8), range(8, 13)]):
    idx = list(idx); cols = 4; nr = (len(idx) + cols - 1) // cols
    S = Image.new('RGB', (cols * cw + 40, nr * ch + 140), (255, 255, 255)); sd = ImageDraw.Draw(S)
    sd.text((20, 20), f'OZEMPIC, EXPLAINED LIKE YOU\'RE 5 · flat 2D storyboard ({sheet + 1}/2)', font=F(44), fill=INK)
    sd.text((20, 80), '9:16 short · ~55 s · 13 shots · flat 2D explainer style · one key frame per shot', font=F(26, False), fill=(110, 110, 110))
    for k, i in enumerate(idx): S.paste(cards[i], (20 + (k % cols) * cw, 130 + (k // cols) * ch))
    S.save(f'/home/user/about/ozempic/ozempic-flat-storyboard-{sheet + 1}.png', optimize=True)
print('ok')
