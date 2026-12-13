"""Synthesizes the soundtrack (drone, heartbeat, pings, riser, impacts) from story.json -> audio.wav"""
import json, wave, os
import numpy as np
D = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(D, 'story.json')))
SR = 44100; N = int(S['duration'] * SR); t = np.arange(N) / SR
rng = np.random.default_rng(7)
mix = np.zeros((N, 2))

def add(sig, at, gain=1.0, pan=0.0):
    i = int(at * SR); sig = sig[: max(0, N - i)]
    mix[i:i + len(sig), 0] += sig * gain * (1 - max(0, pan))
    mix[i:i + len(sig), 1] += sig * gain * (1 + min(0, pan))

def env(n, a, d):
    x = np.arange(n) / SR
    return np.minimum(1, x / max(a, 1e-4)) * np.exp(-x / d)

def lowpass(x, k):
    # one-pole lowpass
    y = np.zeros_like(x); a = k; acc = 0.0
    for i in range(len(x)): acc += a * (x[i] - acc); y[i] = acc
    return y

# --- drone bed (until end card), swells in tension
end_at = S['endCard']['at']
lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.13 * t)
drone = (np.sin(2*np.pi*55*t) + 0.6*np.sin(2*np.pi*55.4*t) + 0.35*np.sin(2*np.pi*82.4*t) + 0.15*np.sin(2*np.pi*164.8*t+np.sin(t)))
noise = np.convolve(rng.standard_normal(N), np.ones(60)/60, mode='same')
bed = (drone * 0.12 + noise * 0.25) * lfo * np.clip(t / 2.5, 0, 1) * (1 + 0.8 * np.clip((t - 15) / 7, 0, 1))
bed *= np.clip((end_at - t) / 0.3, 0, 1)
mix += bed[:, None]

# --- end-card pad (minor chord, warm) to close
pad_t = t - end_at
padmask = pad_t > 0
chord = [110, 130.81, 164.81, 220]
pad = sum(np.sin(2*np.pi*f*t + 0.3*np.sin(2*np.pi*0.5*t)) for f in chord) * 0.06
pad *= np.clip(pad_t / 1.2, 0, 1) * np.clip((S['duration'] - t) / 1.0, 0, 1) * padmask
mix += pad[:, None]

# --- heartbeat
def thump(freq=55, dur=0.18):
    n = int(dur * SR); x = np.arange(n) / SR
    f = freq * (1 + 1.5 * np.exp(-x * 40))
    return np.sin(2*np.pi*np.cumsum(f)/SR) * env(n, 0.004, 0.05)
for a, b, bpm in S['sfx']['heartbeat']:
    beat = 60 / bpm; k = a
    while k < b:
        add(thump(), k, 0.9); add(thump(50), k + 0.17, 0.6); k += beat

# --- phone buzz
for at in S['sfx']['buzz']:
    n = int(0.9 * SR); x = np.arange(n) / SR
    gate = ((x % 0.45) < 0.32).astype(float)
    buzz = np.sign(np.sin(2*np.pi*165*x)) * 0.5 + np.sin(2*np.pi*330*x) * 0.3
    add(lowpass(buzz * gate, 0.15) * np.clip((0.9 - x) * 8, 0, 1), at, 0.35)

# --- message received / sent
def ping():
    n = int(0.35 * SR); x = np.arange(n) / SR
    return (np.sin(2*np.pi*1318*x) * env(n, .002, .06) + np.sin(2*np.pi*1760*x) * np.where(x > .07, env(n, .002, .09), 0) )
def whoosh():
    n = int(0.22 * SR); x = np.arange(n) / SR
    return lowpass(rng.standard_normal(n), 0.25) * np.sin(np.pi * x / x[-1]) ** 2
for m in S['messages']:
    if m['from'] == 'them': add(ping(), m['at'], 0.22, pan=0.1)
    else: add(whoosh(), m['at'], 0.35, pan=-0.1)
add(ping(), S['banner']['at'], 0.3)

# --- typing ticks for "me"
for ty in S['typing']:
    if ty['from'] != 'me': continue
    k = ty['at']
    while k < ty['until'] - 0.2:
        n = int(0.02 * SR); add(rng.standard_normal(n) * env(n, .0005, .004), k, 0.25); k += 0.08 + rng.random() * 0.06

# --- risers
for a, b in S['sfx']['riser']:
    n = int((b - a) * SR); x = np.arange(n) / n
    r = lowpass(rng.standard_normal(n), 0.03 + 0.4 * x[0]) if False else rng.standard_normal(n)
    # crude sweeping filter: blend smoothed and raw by progress
    sm = np.convolve(r, np.ones(40)/40, mode='same')
    sweep = sm * (1 - x) + r * x * 0.5
    tone = np.sin(2*np.pi*np.cumsum(200 + 600 * x**2) / SR) * 0.3
    add((sweep + tone) * x**2, a, 0.35)

# --- impacts (boom + sub drop)
def impact():
    n = int(2.2 * SR); x = np.arange(n) / SR
    f = 30 + 90 * np.exp(-x * 8)
    sub = np.sin(2*np.pi*np.cumsum(f)/SR) * env(n, .002, .6)
    crack = np.convolve(rng.standard_normal(n), np.ones(8)/8, mode='same') * env(n, .001, .05)
    return sub + crack * 0.6
for at in S['sfx']['impact']:
    add(impact(), at, 0.9 if at != S['sfx']['impact'][-1] else 0.6)

# silence the bed briefly right before the banner (tension gap)
gap = (t > S['banner']['at'] - 0.35) & (t < S['banner']['at'])
mix[gap] *= 0.15

mix /= np.max(np.abs(mix)) / 0.89
pcm = (mix * 32767).astype(np.int16)
with wave.open(os.path.join(D, 'audio.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('audio.wav', len(pcm) / SR, 's')
