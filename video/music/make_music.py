"""Rayan ad soundtrack, synthesized from scratch (royalty-free by construction).

20 s at 120 BPM (1 beat = 0.5 s = 15 frames at 30 fps), A minor, Am-F-C-G.
  0-4 s   intro: notification dings on each message pop, filtered plucks, riser
  4 s     DROP 1 (Rayan appears)
  4-12 s  groove: kick, claps, hats, bass, sidechained chords, pluck hook
  11-12 s snare roll + riser
  12 s    DROP 2 (the report)
  12-18 s groove + top hook
  18 s    final hit (end card), reverb tail to 20 s
Writes public/music.wav next to this folder's parent.
"""
import json
import wave
from pathlib import Path

import os

import numpy as np

# VARIANT=ig: the Instagram ad (same structure and cues, new key, chords and hook)
VARIANT = os.environ.get("VARIANT", "")

SR = 44100
BPM = 120
BEAT = 60 / BPM
# ig2: the 25 s Instagram + WhatsApp ad (drop 2 lasts until 20 s, then a lighter outro under the end card)
LONG = VARIANT == "ig2"
DUR = 25.0 if LONG else 20.0
N = int(SR * DUR)
rng = np.random.default_rng(11 if os.environ.get("VARIANT", "").startswith("ig") else 7)

L = np.zeros(N)
R = np.zeros(N)


def t_(sec):
    return np.arange(int(sec * SR)) / SR


def place(sig, at, gain=1.0, pan=0.0):
    """Mix a mono signal at time `at` (s), constant-power pan -1..1."""
    i = int(at * SR)
    if i >= N:
        return
    sig = sig[: N - i] * gain
    a = (pan + 1) * np.pi / 4
    L[i : i + len(sig)] += sig * np.cos(a)
    R[i : i + len(sig)] += sig * np.sin(a)


def fft_filter(x, lo=None, hi=None):
    """Brick-ish band filter with soft edges, good enough for drums and sweeps."""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    g = np.ones_like(f)
    if lo:
        g *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi:
        g *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * g, len(x))


def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(1, t / a) * np.exp(-t / d)


def note(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def saw(freq, sec, detune=0.0):
    t = t_(sec)
    out = np.zeros_like(t)
    for d in (-detune, 0, detune) if detune else (0,):
        ph = (t * freq * (1 + d) + rng.random()) % 1
        out += 2 * ph - 1
    return out / (3 if detune else 1)


# ---------- drums ----------

def kick():
    t = t_(0.45)
    f = 45 + 110 * np.exp(-t / 0.035)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.18)
    click = fft_filter(rng.standard_normal(len(t)), lo=2000) * np.exp(-t / 0.004) * 0.4
    return np.tanh(1.6 * (body + click))


def clap():
    n = int(0.3 * SR)
    noise = fft_filter(rng.standard_normal(n), lo=900, hi=6000)
    e = np.zeros(n)
    for k, off in enumerate((0, 0.011, 0.022)):
        i = int(off * SR)
        e[i:] += env(n - i, 0.0005, 0.012 if k < 2 else 0.12)
    return noise * e * 0.9


def hat(open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    return fft_filter(rng.standard_normal(n), lo=7000) * env(n, 0.0005, 0.09 if open_ else 0.018) * 0.5


def snare_roll(start, end, steps):
    for k in range(steps):
        at = start + (end - start) * k / steps
        place(clap() * (0.3 + 0.7 * k / steps), at, 0.5, pan=0.2 * (-1) ** k)


# ---------- fx ----------

def ding(freq=1318.5):
    t = t_(0.6)
    s = (np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(2 * np.pi * freq * 1.5 * t) + 0.25 * np.sin(2 * np.pi * freq * 2.01 * t))
    return s * env(len(t), 0.001, 0.16) * 0.35


def riser(sec):
    t = t_(sec)
    noise = rng.standard_normal(len(t))
    # sweep: progressively brighter noise + rising sine
    out = np.zeros_like(t)
    chunks = 24
    for c in range(chunks):
        a, b = len(t) * c // chunks, len(t) * (c + 1) // chunks
        hi = 800 * 2 ** (c / chunks * 4)
        out[a:b] = fft_filter(noise, lo=200, hi=hi)[a:b]
    tone = np.sin(2 * np.pi * np.cumsum(200 * 2 ** (t / sec * 3)) / SR) * 0.25
    return (out * 0.6 + tone) * (t / sec) ** 2


def impact():
    t = t_(2.4)
    boom = np.sin(2 * np.pi * np.cumsum(30 + 70 * np.exp(-t / 0.08)) / SR) * np.exp(-t / 0.7)
    crash = fft_filter(rng.standard_normal(len(t)), lo=3000) * np.exp(-t / 0.9) * 0.35
    return np.tanh(1.3 * boom) + crash


def whoosh(sec=0.45, up=True):
    t = t_(sec)
    noise = rng.standard_normal(len(t))
    out = np.zeros_like(t)
    chunks = 12
    for c in range(chunks):
        a, b = len(t) * c // chunks, len(t) * (c + 1) // chunks
        x = c / chunks if up else 1 - c / chunks
        out[a:b] = fft_filter(noise, lo=400 + 3000 * x, hi=1500 + 7000 * x)[a:b]
    shape = np.sin(np.pi * t / sec) ** 2
    return out * shape * 0.45


def reverb(x, sec=1.6, mix=0.25):
    n = int(sec * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR / (sec / 5))
    ir = fft_filter(ir, hi=6000)
    wet = np.fft.irfft(np.fft.rfft(x, len(x) + n) * np.fft.rfft(ir, len(x) + n), len(x) + n)[: len(x)]
    wet /= np.max(np.abs(wet)) + 1e-9
    return x * (1 - mix) + wet * mix * np.max(np.abs(x))


# ---------- music ----------

CHORDS_IG = [  # F#m D A E, one bar each: brighter, a tone up
    (54, [54, 57, 61, 66]),
    (50, [50, 54, 57, 62]),
    (45, [49, 52, 57, 61]),
    (52, [52, 56, 59, 64]),
]
HOOK_IG = [78, 81, 83, 81, 78, 76, 78, 85]  # bouncier, ends on a lift

CHORDS = [  # Am F C G, one bar (2 s) each
    (57, [57, 60, 64, 69]),
    (53, [53, 57, 60, 65]),
    (48, [52, 55, 60, 64]),
    (55, [55, 59, 62, 67]),
]
HOOK = [76, 74, 72, 74, 76, 79, 76, 72]  # eighth notes, catchy rise
if VARIANT in ("ig", "ig2"):
    CHORDS, HOOK = CHORDS_IG, HOOK_IG


def pluck(midi, sec=0.22, bright=5000):
    s = saw(note(midi), sec, detune=0.006)
    return fft_filter(s, hi=bright) * env(len(s), 0.002, 0.12)


def pad(chord, sec):
    s = sum(saw(note(m), sec, detune=0.012) for m in chord) / len(chord)
    return fft_filter(s, hi=2600) * 0.5


def bass(midi, sec):
    s = saw(note(midi - 12), sec) * 0.7 + np.sin(2 * np.pi * note(midi - 24) * t_(sec)) * 0.8
    return fft_filter(s, hi=500) * env(len(s), 0.004, sec * 0.9)


events = {"drops": [4.0, 12.0], "final": 18.0, "beats": []}
kick_times = []

# Intro 0-4 s: dings on the first message pops, filtered plucks, riser
for k, at in enumerate([0.0, 0.5, 1.0, 1.5]):
    place(ding(1318.5 if k % 2 == 0 else 1567.98), at, 1.8, pan=-0.3 + 0.2 * k)
for b in range(8):
    chord_root, chord = CHORDS[(b // 4) % 4]
    for i, m in enumerate(HOOK[: 8]):
        if b < 4 and i % 2:
            continue
    place(pluck(HOOK[b % 8] - 12, bright=1600 + b * 400), b * BEAT, 0.8, pan=0.25 * (-1) ** b)
    place(kick() * 0.5, b * BEAT, 0.35 if b % 2 == 0 else 0.0)
for b in range(8):
    place(hat(), b * BEAT + BEAT / 2, 0.5 + b * 0.06, pan=0.3)
place(riser(2.0), 2.0, 0.9)
place(kick(), 3.0, 0.6)
place(kick(), 3.5, 0.7)
place(kick(), 3.75, 0.8)

# Grooves 4-12 s and 12-18 s
END2 = 20.0 if LONG else 18.0
for start, end, top in ((4.0, 12.0, False), (12.0, END2, True)):
    bars = int((end - start) / (4 * BEAT))
    for bar in range(bars):
        t0 = start + bar * 4 * BEAT
        root, chord = CHORDS[bar % 4]
        place(pad(chord, 4 * BEAT), t0, 0.32)
        for beat in range(4):
            at = t0 + beat * BEAT
            kick_times.append(at)
            place(kick(), at, 1.0)
            place(bass(root, BEAT * 0.9), at + BEAT / 2, 0.55)
            if beat % 2 == 1:
                place(clap(), at, 0.7, pan=0.05)
            for h in range(4):
                place(hat(open_=(h == 2)), at + h * BEAT / 4, 0.32 if h % 2 else 0.18, pan=0.35 if h % 2 else -0.35)
        for i, m in enumerate(HOOK):
            place(pluck(m + (12 if top and i % 4 == 3 else 0)), t0 + i * BEAT / 2, 0.42 if top else 0.3, pan=-0.2 + 0.4 * (i % 2))

# Fills and hits
snare_roll(11.0, 12.0, 16)
place(riser(1.5), 10.5, 0.6)
for at in (4.0, 12.0):
    place(impact(), at, 0.9)
place(whoosh(0.5, up=True), 7.5, 0.8)
place(whoosh(0.5, up=False), 9.5, 0.7)
place(whoosh(0.4, up=True), 15.6, 0.8)
place(riser(1.0), END2 - 1.0, 0.5)
place(impact(), END2, 1.0)
if LONG:
    # 6 s: the "NEW" moment gets its own hit
    place(impact() * 0.7, 6.0, 0.8)
    place(whoosh(0.45, up=True), 5.55, 0.8)
    # 20-24.5 s: lighter groove under the end card, last ding at 24 s
    for b in range(9):
        at = END2 + b * BEAT
        kick_times.append(at)
        place(kick(), at, 0.55)
        place(hat(), at + BEAT / 2, 0.25, pan=0.3)
    root, chord = CHORDS[0]
    place(pad(chord, 4.5) * np.linspace(1, 0.2, int(4.5 * SR)), END2, 0.35)
    place(ding(1760), 23.0, 0.7)
    place(ding(2093), 24.0, 0.6)
root, chord = CHORDS[0]
place(pad(chord, 2.0) * np.linspace(1, 0, int(2.0 * SR)), END2, 0.5)
place(pluck(81, 0.6, 7000), END2, 0.5)
place(ding(1760), END2 + 0.5, 0.6)

# Sidechain: duck everything (but the kick itself is mixed in) after each kick
duck = np.ones(N)
for at in kick_times:
    i = int(at * SR)
    n = int(0.22 * SR)
    seg = 1 - 0.55 * np.exp(-np.arange(n) / SR / 0.07)
    duck[i : i + n] = np.minimum(duck[i : i + n], seg[: max(0, min(n, N - i))])
# re-add kicks on top of the ducked mix
KL, KR = np.zeros(N), np.zeros(N)
for at in kick_times:
    i = int(at * SR)
    k = kick()[: N - i]
    KL[i : i + len(k)] += k * 0.9
    KR[i : i + len(k)] += k * 0.9

mixL = reverb(L, mix=0.18) * duck + KL
mixR = reverb(R, mix=0.18) * duck + KR

# Master: gentle glue, soft clip, fade out
master = np.stack([mixL, mixR])
master /= np.max(np.abs(master)) + 1e-9
master = np.tanh(master * 1.6) / np.tanh(1.6)
fade = np.ones(N)
fade[-int(0.6 * SR) :] = np.linspace(1, 0, int(0.6 * SR))
master *= fade * 0.95

out = Path(__file__).resolve().parent.parent / "public" / (f"music-{VARIANT}.wav" if VARIANT else "music.wav")
out.parent.mkdir(parents=True, exist_ok=True)
pcm = (master.T * 32767).astype("<i2")
with wave.open(str(out), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
events["beats"] = [round(b * BEAT, 3) for b in range(int(DUR / BEAT))]
(out.parent / (f"music-{VARIANT}-events.json" if VARIANT else "music-events.json")).write_text(json.dumps(events))
print("wrote", out)
