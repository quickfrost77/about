import subprocess, wave, numpy as np
from numpy.fft import rfft, irfft
SR = 44100; TOTAL = 52.0; N = int(TOTAL * SR)
rng = np.random.default_rng(11)
def T(n): return np.arange(n) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def load(p):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', p, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'])
    return np.frombuffer(raw, np.int16).astype(np.float64) / 32768
def add(buf, x, at, g=1.0):
    s = int(at * SR)
    if s >= N or s < 0: return
    e = min(N, s + len(x)); buf[s:e] += g * x[:e - s]
def env(n, a, d): t = T(n); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def lp(x, k): return np.convolve(x, np.ones(k) / k, 'same')
def reverb(x, secs=2.5, mix=0.35, seed=0):
    r = np.random.default_rng(seed); n = int(secs * SR)
    ir = r.standard_normal(n) * np.exp(-T(n) / (secs / 5)); ir /= np.sqrt((ir ** 2).sum())
    L = 1 << int(np.ceil(np.log2(len(x) + n)))
    return x * (1 - mix) + irfft(rfft(x, L) * rfft(ir, L), L)[:len(x)] * mix * 3

music = np.zeros(N); drums = np.zeros(N); fx = np.zeros(N); voice = np.zeros(N)

def tanpura(f, dur=3.5):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for h in range(1, 14):
        x += np.sin(2 * np.pi * f * h * t + rng.random()) / h ** 0.9 * np.exp(-t / (2.4 / (1 + h * .08))) * (1 + .5 * np.sin(2 * np.pi * .7 * t * h))
    return x * env(n, .01, 2.5)
notes = [hz(45), hz(50 + 12), hz(50 + 12), hz(50)]
x, k = 0.2, 0
while x < 32.0:
    add(music, tanpura(notes[k % 4]), x, 0.11); x += 1.15; k += 1
t = T(N)
drone = np.sin(2 * np.pi * hz(38) * t) + .5 * np.sin(2 * np.pi * hz(45) * t * 1.002) + .3 * np.sin(2 * np.pi * hz(41) * t)
music += drone * np.interp(t, [0, 2, 5.6, 9.6, 15.8, 24, 32, 39.6, 47, 50, 52], [0, .5, .6, .8, 1, .9, .6, 1, 1.2, .8, 0]) * .2

def taiko(f=55, d=.5, nz=.4):
    m = int(1.5 * SR); tt = T(m)
    return np.sin(2 * np.pi * (f + 70 * np.exp(-tt * 25)) * tt) * env(m, .002, d) + lp(rng.standard_normal(m), 8) * env(m, .001, .06) * nz
def thump(f=50):
    m = int(.3 * SR); tt = T(m); return np.sin(2 * np.pi * (f + 40 * np.exp(-tt * 30)) * tt) * env(m, .003, .12)
def clack():
    m = int(.08 * SR); tt = T(m)
    return (np.sin(2 * np.pi * 2300 * tt) + .6 * np.sin(2 * np.pi * 3700 * tt) + .5 * rng.standard_normal(m)) * env(m, .0005, .012)
def clang():
    m = int(1.2 * SR); tt = T(m)
    return sum(np.sin(2 * np.pi * f * tt) * np.exp(-tt / d) for f, d in [(1230, .5), (2770, .3), (3910, .2), (5310, .12)]) * .4
def whoosh(d=.8):
    n = int(d * SR); return lp(rng.standard_normal(n), 10) * np.sin(np.pi * T(n) / d) ** 2

add(drums, taiko(40, 1.2, .6), 0.0, 1.0)
for x in [5.6, 9.6, 26.7, 39.6]: add(fx, whoosh(), x - .4, .35)
x = 5.6
while x < 15.8: add(drums, thump(), x, .8); add(drums, thump(45), x + .22, .5); x += 60 / 76
for x in np.arange(10.0, 15.5, 0.9): add(fx, clack(), x + rng.random() * .3, .18)
for k in range(5):
    s0 = 15.8 + k * 1.6; x = s0
    while x < s0 + .85: add(fx, clack(), x, .22); x += .04 + .2 * ((x - s0) / .85) ** 1.5
    add(drums, taiko(48 - 3 * k, .6 + .1 * k, .8), s0 + .95, 1.0 + .15 * k)
    add(fx, clang(), s0 + .95, .15 + .05 * k)
    for b in range(4): add(drums, taiko(90, .1, .5), s0 + b * .4, .25)
def pad(chord, dur, a=1.5):
    n = int(dur * SR); tt = T(n); y = np.zeros(n)
    for m in chord:
        for det in (.997, 1., 1.003):
            ph = 2 * np.pi * hz(m) * det * tt; y += sum(np.sin(ph * h) / h for h in range(1, 6))
    return lp(y, 6) * np.minimum(1, tt / a) * np.minimum(1, (dur - tt) / 1.)
add(music, pad([38, 45, 50, 53], 5.8, 2.0), 26.7, .035)
add(music, pad([50, 57, 62, 66, 69], 7.6, 1.5), 32.3, .04)
def bansuri(m, dur):
    n = int(dur * SR); tt = T(n)
    f = hz(m) * (1 + .008 * np.sin(2 * np.pi * 5.5 * tt) * np.minimum(1, tt / .3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) + .25 * np.sin(2 * ph) + .08 * np.sin(3 * ph) + lp(rng.standard_normal(n), 3) * .06
    return y * np.minimum(1, tt / .08) * np.minimum(1, (dur - tt) / .12)
phrase = [(74, .5), (76, .5), (78, 1.0), (81, .6), (78, .4), (76, .8), (74, .5), (76, .5), (71, 1.2)]
x = 33.6
for m, dd in phrase: add(music, bansuri(m, dd + .05), x, .11); x += dd
add(drums, taiko(36, 1.5, .4), 32.4, .9)
def thunder(d=3.0):
    n = int(d * SR); y = lp(lp(rng.standard_normal(n), 60), 40); return y / np.abs(y).max() * env(n, .02, .9)
for s0 in (39.6, 42.3): add(fx, thunder(), s0, 1.0)
for x in np.arange(39.6, 44.6, 60 / 100): add(drums, taiko(60, .3, .4), x, .45)
add(drums, taiko(30, 1.6, 1.0), 44.95, 2.0); add(fx, thunder(), 44.95, 1.4); add(fx, clang(), 44.95, .3)
n = int(1.5 * SR); tt = T(n)
add(fx, lp((rng.standard_normal(n) * .5 + np.sin(2 * np.pi * (200 * tt + 400 * tt ** 2))) * (tt / 1.5) ** 2, 3), 45.5, .25)
add(drums, taiko(32, 2.0, 1.0), 47.0, 1.6)
m = int(3 * SR); tt = T(m); add(drums, np.sin(2 * np.pi * (30 + 30 * np.exp(-tt * 2)) * tt) * env(m, .01, 1.2), 47.0, 1.0)
add(music, pad([50, 57, 62, 65, 69], 5.0), 47.0, .045)
x = 47.3; k = 0
while x < 51.5: add(music, tanpura(notes[k % 4]), x, 0.1); x += 1.15; k += 1

for name, at in [('n1', 0.25), ('du', 5.7), ('sk', 9.7), ('sk2', 24.0), ('dr', 26.9), ('dr2', 32.4), ('bh', 39.8), ('n2', 47.0)]:
    v = load(f'audio/{name}.mp3'); add(voice, v / (np.abs(v).max() + 1e-6) * .95, at)
vd = np.abs(voice) > .02; duck = 1 - .45 * lp(vd.astype(float), int(.3 * SR))
mix = reverb(music, 3.0, .4, 3) * duck + reverb(drums, 2.0, .25, 4) * .9 + reverb(fx, 2.5, .35, 5) * .8 + reverb(voice, 2.2, .22, 2) * 1.15
fade = int(1.5 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
mix = np.tanh(mix / np.abs(mix).max() * 1.6) / np.tanh(1.6) * .97
with wave.open('audio/mix.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype(np.int16).tobytes())
print('audio ok')
