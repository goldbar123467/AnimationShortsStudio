"""
A story short's sound (src/shorts): every voice line at its time, the sound gags and the music, mixed to
one WAV that `npm run short -- mix` puts under the frames. Nothing is sampled: the music and the effects are made
here from sine waves, noise and filters, so the film's whole sound is made here (the voices are Kokoro's).

    <kokoro>/venv/bin/python -I scripts/shorts/mix.py <timeline.json> <voice dir> <out.wav>

timeline.json is `npm run short -- timeline <id>`: the voices (line id, start), the sounds (name, start, volume) and
the music cues (track, start). Each music cue starts its track from its first beat and plays it until the next cue
(`none` is silence); the music ducks under the voices.
"""

import json
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 48000
RNG = np.random.default_rng(7)


def t_of(dur):
    return np.arange(int(dur * SR)) / SR


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def lp(x, hz, order=2):
    return sosfilt(butter(order, min(hz, SR * 0.45), "low", fs=SR, output="sos"), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, SR * 0.45)], "band", fs=SR, output="sos"), x)


def env(n, a=0.005, r=0.05):
    """An attack and a release over n samples."""
    e = np.ones(n)
    na, nr = min(n, int(a * SR)), min(n, int(r * SR))
    if na:
        e[:na] = np.linspace(0, 1, na)
    if nr:
        e[-nr:] *= np.linspace(1, 0, nr)
    return e


def saw(f, t, n=24):
    """A band-limited sawtooth (its first harmonics under Nyquist)."""
    out = np.zeros_like(t)
    for k in range(1, n + 1):
        if k * np.max(np.atleast_1d(f)) > SR * 0.45:
            break
        out += np.sin(2 * np.pi * k * f * t) / k
    return out * 0.6


def noise(n):
    return RNG.uniform(-1, 1, n)


def place(buf, x, at, gain=1.0):
    i = int(at * SR)
    if i >= len(buf) or i + len(x) <= 0:
        return
    if i < 0:
        x, i = x[-i:], 0
    j = min(len(buf), i + len(x))
    buf[i:j] += x[: j - i] * gain


# ---- instruments (one note each)


def marimba(f, dur):
    t = t_of(max(dur, 0.35))
    mod = np.sin(2 * np.pi * 4 * f * t) * 2.2 * np.exp(-t / 0.02)
    return np.sin(2 * np.pi * f * t + mod) * np.exp(-t / 0.22) * env(len(t), 0.002, 0.03)


def pizz(f, dur):
    t = t_of(max(dur, 0.3))
    out = np.zeros_like(t)
    for k in range(1, 9):
        out += np.sin(2 * np.pi * k * f * t) / k**1.3 * np.exp(-t * (5 + 2.2 * k))
    return out * env(len(t), 0.003, 0.04) * 0.8


def bell(f, dur):
    t = t_of(max(dur, 1.2))
    out = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.7) + 0.4 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.25) + 0.2 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t / 0.12)
    return out * env(len(t), 0.002, 0.08) * 0.5


def piano(f, dur):
    t = t_of(max(dur, 1.4))
    out = np.zeros_like(t)
    for k in range(1, 7):
        out += np.sin(2 * np.pi * k * f * t * (1 + 0.0004 * k * k)) / k**1.6 * np.exp(-t * (1.6 + 0.9 * k))
    return out * env(len(t), 0.004, 0.1) * 0.7


def pad(fs, dur, cutoff=1400):
    t = t_of(dur + 0.4)
    out = np.zeros_like(t)
    for f in fs:
        for cents in (-7, 0, 7):
            out += saw(f * 2 ** (cents / 1200), t, 12)
    out = lp(out, cutoff) / (len(fs) * 3)
    return out * env(len(t), 0.25, 0.4)


def brass(fs, dur):
    t = t_of(dur + 0.15)
    raw = sum(saw(f * 2 ** (c / 1200), t, 20) for f in fs for c in (-5, 5)) / (len(fs) * 2)
    bright, dark = lp(raw, 3200), lp(raw, 700)
    k = np.exp(-t / 0.12)
    return (bright * k + dark * (1 - k)) * env(len(t), 0.01, 0.12)


def kick(level=1.0):
    t = t_of(0.4)
    f = 45 + 110 * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13) * level


def snare(level=1.0, tail=0.16):
    t = t_of(tail * 2)
    return (bp(noise(len(t)), 1200, 7000) * np.exp(-t / tail) * 0.8 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05) * 0.5) * level


def hat(level=1.0):
    t = t_of(0.08)
    return hp(noise(len(t)), 7000) * np.exp(-t / 0.02) * level * 0.5


def clap(level=1.0):
    t = t_of(0.25)
    burst = np.zeros_like(t)
    for d in (0, 0.012, 0.024):
        place(burst, bp(noise(int(0.2 * SR)), 900, 5000) * np.exp(-t_of(0.2) / 0.03), d)
    return burst * level * 0.7


def timp(f=65, level=1.0):
    t = t_of(1.0)
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 0.35) + lp(noise(len(t)), 400) * np.exp(-t / 0.06) * 0.4) * level


def cymbal(level=1.0, tail=1.2):
    t = t_of(tail * 2)
    return hp(noise(len(t)), 5000) * np.exp(-t / tail) * level * 0.35


def tick(level=1.0):
    t = t_of(0.03)
    return np.sign(np.sin(2 * np.pi * 2400 * t)) * np.exp(-t / 0.006) * level * 0.3


# ---- the tracks: a loop of bars each, its notes as (beat, midi, beats long)

C, Am, F, G = (48, 52, 55), (45, 48, 52), (41, 45, 48), (43, 47, 50)


def render(bpm, bars, parts, gain):
    beat = 60.0 / bpm
    buf = np.zeros(int(bars * 4 * beat * SR) + SR * 2)
    for fn, notes, g in parts:
        for b, m, d in notes:
            if m is None:
                continue
            x = fn(m, d * beat) if callable(fn) else None
            place(buf, x, b * beat, g)
    n = int(bars * 4 * beat * SR)
    # what rings past the loop's end comes in again at its start
    head = buf[:n].copy()
    tail = buf[n:]
    head[: len(tail)] += tail
    return head * gain


def eighths(bar, pitches):
    return [(bar * 4 + i * 0.5, p, 0.5) for i, p in enumerate(pitches)]


def bouncy():
    mel = [[76, 79, 84, 79, 76, None, 79, None], [81, 84, 88, 84, 81, None, 76, None], [77, 81, 84, 81, 77, 81, 84, 86], [83, None, 86, None, 79, None, None, None],
           [79, 76, 72, 76, 79, None, 84, None], [76, 81, 84, 81, 88, None, 86, 84], [81, None, 84, None, 89, None, 88, 86], [86, 83, 79, 83, 84, None, None, None]]
    chords = [C, Am, F, G] * 2
    notes, bass, chick, drums = [], [], [], []
    for b in range(8):
        notes += eighths(b, mel[b])
        r = chords[b][0]
        bass += [(b * 4, r - 12, 0.4), (b * 4 + 1, r - 5, 0.4), (b * 4 + 2, r - 12, 0.4), (b * 4 + 3, r - 5, 0.4), (b * 4 + 3.5, chords[b][1] - 12, 0.3)]
        for off in (0.5, 1.5, 2.5, 3.5):
            chick += [(b * 4 + off, m + 12, 0.25) for m in chords[b]]
        drums += [(b * 4, "k"), (b * 4 + 2, "k"), (b * 4 + 1, "c"), (b * 4 + 3, "c")] + [(b * 4 + i * 0.5, "h") for i in range(8)]
    out = render(118, 8, [(lambda m, d: marimba(midi(m), d), notes, 0.42), (lambda m, d: marimba(midi(m + 12), d), notes, 0.1), (lambda m, d: pizz(midi(m), d), bass, 0.55), (lambda m, d: marimba(midi(m), d), chick, 0.07)], 1.0)
    return out + drum_track(118, 8, drums, {"k": kick(0.55), "c": clap(0.35), "h": hat(0.25)})


def drum_track(bpm, bars, hits, kit):
    beat = 60.0 / bpm
    n = int(bars * 4 * beat * SR)
    buf = np.zeros(n + SR)
    for b, k in hits:
        place(buf, kit[k], b * beat)
    out = buf[:n].copy()
    out[: SR] += buf[n:]
    return out


def sad():
    chords = [(57, 64, 69, 72), (53, 60, 65, 69), (48, 55, 60, 64), (52, 56, 59, 64)]
    arps, pads, bass = [], [], []
    for b, ch in enumerate(chords):
        seq = [ch[0], ch[1], ch[2], ch[3], ch[2] + 12 if b == 2 else ch[3] + 3 if b == 0 else ch[3], ch[3], ch[2], ch[1]]
        arps += [(b * 4 + i * 0.5, m, 1.0) for i, m in enumerate(seq)]
        pads.append((b * 4, ch, 4))
        bass.append((b * 4, ch[0] - 12, 4))
    out = render(72, 4, [(lambda m, d: piano(midi(m), d), arps, 0.32), (lambda m, d: piano(midi(m), d), bass, 0.3)], 1.0)
    out += render(72, 4, [(lambda ch, d: pad([midi(x) for x in ch], d, 900), pads, 0.18)], 1.0)
    return out


def warm():
    chords = [(53, 57, 60), (52, 55, 60), (50, 53, 57), (46, 50, 53)]
    box, pads, bass = [], [], []
    for b, ch in enumerate(chords):
        seq = [ch[0] + 24, ch[1] + 24, ch[2] + 24, ch[1] + 24, ch[2] + 24, ch[0] + 36, ch[2] + 24, ch[1] + 24]
        box += [(b * 4 + i * 0.5, m, 0.5) for i, m in enumerate(seq)]
        pads.append((b * 4, ch, 4))
        bass.append((b * 4, ch[0] - 12, 4))
    out = render(84, 4, [(lambda m, d: bell(midi(m), d), box, 0.16), (lambda m, d: pizz(midi(m), d * 2), bass, 0.4)], 1.0)
    out += render(84, 4, [(lambda ch, d: pad([midi(x) for x in ch], d, 1100), pads, 0.16)], 1.0)
    return out


def march():
    D, Gm, A = (50, 54, 57), (43, 47, 50), (45, 49, 52)
    chords = [D, Gm, A, D]
    mel = [[69, None, 74, None, 78, None, 81, None], [83, None, 81, 79, 78, None, 79, None], [76, None, 81, None, 85, None, 83, 81], [86, None, None, None, 81, None, 86, None]]
    notes, bass, stabs, drums = [], [], [], []
    for b in range(4):
        notes += eighths(b, mel[b])
        r = chords[b][0]
        bass += [(b * 4 + i, r - 12 if i % 2 == 0 else r - 5, 0.35) for i in range(4)]
        stabs += [(b * 4, chords[b], 0.4), (b * 4 + 1.5, chords[b], 0.25)]
        drums += [(b * 4, "k"), (b * 4 + 2, "k")]
        for i, on in enumerate([1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1]):
            if on:
                drums.append((b * 4 + i * 0.25, "s" if i % 4 == 0 else "g"))
    parts = [(lambda m, d: marimba(midi(m), d), notes, 0.4), (lambda m, d: bell(midi(m + 12), d), notes, 0.05), (lambda m, d: pizz(midi(m), d), bass, 0.55)]
    out = render(126, 4, parts, 1.0)
    out += render(126, 4, [(lambda ch, d: brass([midi(x + 12) for x in ch], d), stabs, 0.2)], 1.0)
    return out + drum_track(126, 4, drums, {"k": kick(0.5), "s": snare(0.35), "g": snare(0.12, 0.08)})


def tense():
    ost = [50, 50, 53, 50, 52, 50, 49, 50]
    notes = []
    for b in range(2):
        notes += eighths(b, ost)
    out = render(100, 2, [(lambda m, d: pizz(midi(m - 12), d), notes, 0.5)], 1.0)
    beat = 60 / 100
    n = len(out)
    t = np.arange(n) / SR
    drone = lp(saw(midi(38), t, 16) + saw(midi(45), t, 16) * 0.7, 380) * (0.8 + 0.2 * np.sin(2 * np.pi * t / (beat * 2)))
    out += drone * 0.16
    for i in range(8):
        place(out, tick(0.6), i * beat)
    place(out, timp(55, 0.5), 0)
    place(out, timp(55, 0.35), 4 * beat)
    return out


def epic():
    chords = [(48, 52, 55, 60), (43, 47, 50, 55), (45, 48, 52, 57), (41, 45, 48, 53)]
    mel = [(0, 84, 1), (1, 88, 1), (2, 91, 2), (4, 86, 1), (5, 91, 1), (6, 95, 2), (8, 88, 1), (9, 93, 1), (10, 96, 2), (12, 93, 1), (13, 89, 1), (14, 84, 2)]
    pads = [(b * 4, ch, 4) for b, ch in enumerate(chords)]
    bass = [(b * 4, ch[0] - 12, 4) for b, ch in enumerate(chords)]
    out = render(92, 4, [(lambda ch, d: pad([midi(x) for x in ch] + [midi(ch[0] + 12)], d, 2200), pads, 0.3), (lambda m, d: bell(midi(m), d), mel, 0.22), (lambda m, d: pizz(midi(m), d * 3), bass, 0.5)], 1.0)
    beat = 60 / 92
    for b in range(4):
        place(out, timp(49, 0.55), b * 4 * beat)
        place(out, timp(49, 0.35), (b * 4 + 2) * beat)
    place(out, cymbal(0.7, 1.4), 0)
    return out


def bass808(f, dur):
    """An 808 bass: a sine that drops into its note, long and a little driven."""
    t = t_of(max(dur, 0.6))
    fr = f * (1 + 0.5 * np.exp(-t / 0.03))
    x = np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / 0.55)
    return np.tanh(2.2 * x) * env(len(t), 0.003, 0.08) * 0.7


def pluck(f, dur):
    t = t_of(max(dur, 0.3))
    raw = saw(f, t, 16) + saw(f * 1.005, t, 16)
    return lp(raw, 2600) * np.exp(-t / 0.12) * env(len(t), 0.002, 0.04) * 0.5


def hype():
    """A basketball beat: 808 bass on Am F G E, claps on two and four, swung hats, a plucked hook."""
    chords = [(57, 60, 64), (53, 57, 60), (55, 59, 62), (52, 56, 59)]
    bass, hook, drums = [], [], []
    for b, ch in enumerate(chords):
        r = ch[0] - 24
        bass += [(b * 4, r, 1.5), (b * 4 + 1.75, r, 0.5), (b * 4 + 2.5, r + 12 if b % 2 else r, 1.0), (b * 4 + 3.5, r + 7, 0.5)]
        hook += [(b * 4 + 0.5, ch[2] + 12, 0.25), (b * 4 + 1.0, ch[1] + 12, 0.25), (b * 4 + 2.5, ch[2] + 12, 0.25), (b * 4 + 3.0, ch[0] + 24, 0.25)]
        drums += [(b * 4, "k"), (b * 4 + 1.75, "k"), (b * 4 + 2.5, "k"), (b * 4 + 1, "c"), (b * 4 + 3, "c")]
        for i in range(8):
            # swung: the off-beat sixteenths late
            drums.append((b * 4 + i * 0.5 + (0.06 if i % 2 else 0), "h" if i % 2 else "H"))
    out = render(96, 4, [(lambda m, d: bass808(midi(m), d), bass, 0.6), (lambda m, d: pluck(midi(m), d), hook, 0.3)], 1.0)
    return out + drum_track(96, 4, drums, {"k": kick(0.75), "c": clap(0.55), "h": hat(0.22), "H": hat(0.35)})


def grind():
    """A study montage: a fast trap beat, a ticking synth arpeggio, a low 808 on Dm Bb C A."""
    chords = [(50, 53, 57), (46, 50, 53), (48, 52, 55), (45, 49, 52)]
    arps, bass, drums = [], [], []
    for b, ch in enumerate(chords):
        seq = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24, ch[2] + 12, ch[1] + 12, ch[0] + 24, ch[2] + 12]
        arps += [(b * 4 + i * 0.5, m, 0.4) for i, m in enumerate(seq)]
        bass += [(b * 4, ch[0] - 12, 1.5), (b * 4 + 2.5, ch[0] - 12, 1.0)]
        drums += [(b * 4, "k"), (b * 4 + 2.5, "k"), (b * 4 + 1, "c"), (b * 4 + 3, "c")]
        for i in range(16):
            drums.append((b * 4 + i * 0.25, "H" if i % 4 == 0 else "h"))
        drums += [(b * 4 + 3.625, "h"), (b * 4 + 3.875, "h")]
    out = render(140, 4, [(lambda m, d: pluck(midi(m), d), arps, 0.28), (lambda m, d: bass808(midi(m), d), bass, 0.6)], 1.0)
    return out + drum_track(140, 4, drums, {"k": kick(0.7), "c": clap(0.5), "h": hat(0.18), "H": hat(0.3)})


def quirky():
    """A deadpan storyteller's loop: a detuned toy synth on a sly minor riff, a soft round bass, a lazy lo-fi beat."""

    def toy(m, d):
        t = t_of(d + 0.12)
        # the tape under it drags: a slow wobble in the pitch
        f = midi(m) * (1 + 0.004 * np.sin(2 * np.pi * 0.9 * t + m))
        ph = 2 * np.pi * np.cumsum(f) / SR
        return lp((np.sign(np.sin(ph)) * 0.35 + np.sin(ph) + 0.4 * np.sin(2 * ph * 1.004)) * np.exp(-t / 0.45), 2600) * env(len(t), 0.006, 0.09)

    def round_(m, d):
        t = t_of(d + 0.08)
        return (np.sin(2 * np.pi * midi(m) * t) + 0.25 * np.sin(4 * np.pi * midi(m) * t)) * env(len(t), 0.01, 0.08)

    riff = [[69, None, 72, None, 71, 69, None, 64], [None, 65, None, 69, None, 68, None, None], [67, None, 71, None, 74, None, 71, 67], [None, 68, None, 71, 76, None, None, None]]
    roots = [45, 41, 43, 40]
    notes, bass, chords, drums = [], [], [], []
    for b in range(4):
        notes += eighths(b, riff[b])
        r = roots[b]
        bass += [(b * 4, r, 1.2), (b * 4 + 1.5, r + 7, 0.4), (b * 4 + 2.5, r, 0.9)]
        chords += [(b * 4 + off, r + 12 + i, 0.3) for off in (1, 3) for i in (0, 4 if r in (41, 43, 40) else 3, 7)]
        drums += [(b * 4, "k"), (b * 4 + 2.5, "k"), (b * 4 + 1, "c"), (b * 4 + 3, "c")] + [(b * 4 + i * 0.5, "h") for i in range(8)]
    out = render(104, 4, [(toy, notes, 0.34), (round_, bass, 0.5), (toy, chords, 0.09)], 1.0)
    return lp(out + drum_track(104, 4, drums, {"k": kick(0.6), "c": clap(0.22), "h": hat(0.16)}), 6500)


def suspense():
    """Tension: a low drone, a heartbeat kick, high string tremolo, a clock ticking, a brass hit each bar."""
    beat = 60 / 80
    out = render(80, 4, [], 1.0)
    n = len(out)
    t = np.arange(n) / SR
    drone = lp(saw(midi(38), t, 14) + saw(midi(45), t, 14) * 0.6, 420) * 0.2
    trem = lp(saw(midi(81), t, 6) + saw(midi(84), t, 6), 3000) * (0.5 + 0.5 * np.sin(2 * np.pi * 12 * t)) * 0.035
    out += drone + trem * np.clip(t / 2, 0, 1)
    for b in range(16):
        place(out, kick(0.45), b * beat)
        place(out, kick(0.3), b * beat + 0.22)
        place(out, tick(0.5), b * beat + beat / 2)
    for bar in range(4):
        place(out, brass([midi(50), midi(53), midi(56)], 0.5) * 0.35, bar * 4 * beat)
    return out


def boss():
    """A boss fight: driving drums and toms, a minor string ostinato, a choir-like pad, brass stabs."""
    chords = [(50, 53, 57), (46, 50, 53), (43, 46, 50), (45, 49, 52)]
    ost, pads, stabs, drums = [], [], [], []
    for b, ch in enumerate(chords):
        r = ch[0]
        ost += [(b * 4 + i * 0.25, r + (0, 12, 7, 12, 3, 12, 7, 12)[i % 8], 0.2) for i in range(16)]
        pads.append((b * 4, ch, 4))
        stabs += [(b * 4, ch, 0.35), (b * 4 + 1.5, ch, 0.25), (b * 4 + 3, ch, 0.25)]
        for i in range(4):
            drums.append((b * 4 + i, "k"))
        drums += [(b * 4 + 1, "s"), (b * 4 + 3, "s"), (b * 4 + 3.5, "t"), (b * 4 + 3.75, "t")]
        for i in range(8):
            drums.append((b * 4 + i * 0.5, "h"))
    out = render(150, 4, [(lambda m, d: pluck(midi(m), d), ost, 0.3)], 1.0)
    out += render(150, 4, [(lambda ch, d: pad([midi(x + 12) for x in ch], d, 1800), pads, 0.28), (lambda ch, d: brass([midi(x + 12) for x in ch], d), stabs, 0.22)], 1.0)
    out += drum_track(150, 4, drums, {"k": kick(0.8), "s": snare(0.5), "t": timp(110, 0.45), "h": hat(0.2)})
    return out


def crackle(dur):
    """An old record's dust: soft hiss and pops."""
    n = int(dur * SR)
    out = lp(noise(n), 2500) * 0.02
    pops = RNG.random(n) < 18 / SR
    out[pops] += RNG.uniform(-0.6, 0.6, int(pops.sum()))
    return lp(out, 6000)


def oldtime():
    """A silent film's suspense: piano tremolo on diminished chords, a low octave walking down, record dust over it."""
    beat = 60 / 100
    chords = [(57, 60, 63, 66), (56, 59, 62, 65), (55, 58, 61, 64), (56, 59, 62, 65)]
    out = render(100, 4, [], 1.0)
    for b, ch in enumerate(chords):
        for i in range(32):
            # the tremolo: two notes of the chord by turns, an eighth of a beat each
            m = ch[(i % 2) * 2 + (i // 8) % 2]
            place(out, piano(midi(m + 12), 0.2) * 0.22, (b * 4 + i * 0.125) * beat)
        for k, m in enumerate((ch[0] - 24, ch[0] - 25, ch[0] - 26, ch[0] - 24)):
            place(out, piano(midi(m), 0.9) * 0.55, (b * 4 + k) * beat)
    return out + crackle(len(out) / SR)


def organ(fs, dur):
    """A church organ: stacked sine partials, slow in and out."""
    t = t_of(dur + 0.3)
    out = np.zeros_like(t)
    for f in fs:
        for k, a in ((1, 1.0), (2, 0.5), (3, 0.3), (4, 0.2), (6, 0.1)):
            out += np.sin(2 * np.pi * f * k * t) * a
    return out / (len(fs) * 2.1) * env(len(t), 0.18, 0.3)


def voices(fs, dur):
    """A choir's "aah": saws with vibrato through two formants (an open vowel)."""
    t = t_of(dur + 0.4)
    out = np.zeros_like(t)
    for f in fs:
        for cents, rate in ((-9, 5.1), (0, 5.6), (9, 4.7)):
            fr = f * 2 ** (cents / 1200) * (1 + 0.006 * np.sin(2 * np.pi * rate * t))
            ph = 2 * np.pi * np.cumsum(fr) / SR
            out += sum(np.sin(k * ph) / k for k in range(1, 16) if k * f < SR * 0.4)
    out = bp(out, 600, 1300) * 0.9 + bp(out, 2300, 3200) * 0.35
    return out / (len(fs) * 3) * env(len(t), 0.35, 0.45)


def holy():
    """Heaven opening: an organ and a choir on I IV I V in C, bells on the beats, slow."""
    chords = [(48, 55, 64, 67), (53, 57, 65, 69), (48, 55, 64, 72), (43, 55, 62, 71)]
    pads, organs, bells_ = [], [], []
    for b, ch in enumerate(chords):
        organs.append((b * 4, ch, 4))
        pads.append((b * 4, ch[1:], 4))
        bells_ += [(b * 4, ch[-1] + 12, 2), (b * 4 + 2, ch[-2] + 12, 2)]
    out = render(66, 4, [(lambda ch, d: organ([midi(x) for x in ch], d), organs, 0.5)], 1.0)
    out += render(66, 4, [(lambda ch, d: voices([midi(x + 12) for x in ch], d), pads, 0.75)], 1.0)
    out += render(66, 4, [(lambda m, d: bell(midi(m), d), bells_, 0.18)], 1.0)
    return out


# ---- the "In this town" score: one tune in three moods. The trend's own sound is a slow, even, music-box arpeggio: 84 beats
# a minute in straight eighths, one soft plucked voice around E4 to B5, tuned a little flat like a tired tape, with no
# drums and hardly any bass, never louder than a bed. This tune is ours.

TOWN_BPM = 84
# eight bars: Em7, Em7, C, D7, Em7, G, C, B7, a bar a row in eighths (0 a rest)
TOWN = [
    [71, 76, 79, 74, 76, 71, 0, 74], [71, 76, 79, 83, 81, 79, 0, 76],
    [72, 76, 79, 71, 76, 72, 0, 79], [69, 72, 78, 76, 74, 0, 72, 69],
    [71, 76, 79, 74, 76, 79, 0, 83], [86, 83, 79, 0, 81, 79, 74, 0],
    [84, 79, 76, 0, 83, 79, 76, 72], [75, 78, 81, 0, 78, 75, 71, 0],
]
TOWN_ROOTS = [52, 50, 48, 45, 52, 43, 48, 47]


def tape(f, dur, flat=0.45, soft=0.035, ring=0.27, bright=0.22):
    """A soft pluck off an old tape: nearly a sine, slow to speak, a little flat, its pitch never quite steady."""
    t = t_of(max(dur, ring * 3.4))
    f = f * 2 ** (-flat / 12) * (1 + 0.0028 * np.sin(2 * np.pi * 0.8 * t + f))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + bright * np.sin(2 * ph) + 0.35 * bright * np.sin(3 * ph) + 0.12 * bright * np.sin(5 * ph)
    return x * np.clip(t / soft, 0, 1) ** 0.7 * np.exp(-t / ring) * env(len(t), 0.002, 0.08)


def echoed(x, beat, gain=0.2):
    """The same again three eighths later, quieter; round the loop's end back to its start."""
    return x + np.roll(lp(x, 1800), int(1.5 * beat * SR)) * gain


def town():
    """The storyteller's tune, plain."""
    notes = [n for b, bar in enumerate(TOWN) for n in eighths(b, [m or None for m in bar])]
    low = [(b * 4, r, 2) for b, r in enumerate(TOWN_ROOTS)]
    out = render(TOWN_BPM, 8, [(lambda m, d: tape(midi(m), d), notes, 0.5), (lambda m, d: tape(midi(m - 12), d), notes, 0.13), (lambda m, d: tape(midi(m), d, ring=0.7), low, 0.2)], 1.0)
    return echoed(out, 60 / TOWN_BPM)


def town_dark():
    """The same tune at night: lower, half its notes gone, a drone and a slow heart under it."""
    notes = [(b * 4 + i * 0.5, m - 12, 1.0) for b, bar in enumerate(TOWN) for i, m in enumerate(bar) if m and i % 2 == 0]
    beat = 60 / TOWN_BPM
    out = render(TOWN_BPM, 8, [(lambda m, d: tape(midi(m), d, ring=0.5, bright=0.35), notes, 0.42)], 1.0)
    out = echoed(out, beat, 0.32)
    t = np.arange(len(out)) / SR
    flat = 2 ** (-0.45 / 12)
    out += lp(saw(midi(40) * flat, t, 14) + saw(midi(47) * flat, t, 14) * 0.7, 520) * (0.8 + 0.2 * np.sin(2 * np.pi * t / (beat * 4))) * 0.2
    out += lp(saw(midi(83) * flat, t, 5) + saw(midi(84) * flat, t, 5), 3000) * (0.5 + 0.5 * np.sin(2 * np.pi * 11 * t)) * 0.022
    for b in range(16):
        place(out, kick(0.5), b * 2 * beat)
        place(out, kick(0.32), b * 2 * beat + 0.24)
    return out


def town_home():
    """The same tune come right: its major chords held under it, a bell over it, a round bass."""
    up = {75: 74}  # the one sour note, sweetened
    notes = [(b * 4 + i * 0.5, up.get(m, m), 0.5) for b, bar in enumerate(TOWN) for i, m in enumerate(bar) if m]
    chords = [(55, 59, 62), (55, 59, 64), (52, 55, 60), (54, 57, 60, 62), (55, 59, 62), (55, 59, 62), (52, 55, 60), (54, 57, 62)]
    roots = [43, 52, 48, 50, 43, 47, 48, 50]
    pads = [(b * 4, ch, 4) for b, ch in enumerate(chords)]
    bass = [(b * 4 + o, r, 1.5) for b, r in enumerate(roots) for o in (0, 2)]
    out = render(TOWN_BPM, 8, [(lambda m, d: tape(midi(m), d, 0.0), notes, 0.44), (lambda m, d: bell(midi(m + 12), d), notes[::2], 0.07), (lambda m, d: tape(midi(m), d, 0.0, ring=0.6), bass, 0.34)], 1.0)
    out += render(TOWN_BPM, 8, [(lambda ch, d: pad([midi(x) for x in ch], d, 1500), pads, 0.34)], 1.0)
    return echoed(out, 60 / TOWN_BPM, 0.15)


TRACKS = {"town": (town, 1.0), "townDark": (town_dark, 1.0), "townHome": (town_home, 1.0), "quirky": (quirky, 1.0), "oldtime": (oldtime, 0.9), "holy": (holy, 1.0), "grind": (grind, 0.85), "suspense": (suspense, 1.0), "boss": (boss, 0.85), "bouncy": (bouncy, 0.85), "sad": (sad, 0.9), "warm": (warm, 0.9), "march": (march, 0.85), "tense": (tense, 0.9), "epic": (epic, 0.85), "hype": (hype, 0.85)}

# ---- the sound gags


def sweep_noise(dur, f0, f1, f2, q=1.5):
    """Noise through a band that sweeps f0 → f1 → f2 (a whoosh)."""
    n = int(dur * SR)
    x = noise(n)
    k = np.linspace(0, 1, n)
    fc = np.where(k < 0.5, f0 + (f1 - f0) * (k / 0.5), f1 + (f2 - f1) * ((k - 0.5) / 0.5))
    # a state-variable filter, its cutoff moving sample by sample
    low = band = 0.0
    out = np.zeros(n)
    damp = 1.0 / q
    for i in range(n):
        f = 2 * np.sin(np.pi * fc[i] / SR)
        low += f * band
        high = x[i] - low - damp * band
        band += f * high
        out[i] = band
    return out


def boom():
    t = t_of(1.6)
    f = 38 + 50 * np.exp(-t / 0.08)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.55)
    mid = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f * 2.02) / SR)) * np.exp(-t / 0.18) * 0.35
    thump = lp(noise(len(t)), 300) * np.exp(-t / 0.03) * 0.6
    return (sub + mid + thump) * env(len(t), 0.002, 0.2) * 0.95


def whoosh():
    x = sweep_noise(0.75, 300, 2600, 500, 1.2)
    k = np.linspace(0, 1, len(x))
    return x * np.sin(np.pi * k) ** 1.5 * 1.4


def boing():
    t = t_of(0.75)
    f = 230 + 170 * np.exp(-t / 0.35) * np.sin(2 * np.pi * 15 * t) + 90 * t
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.exp(-t / 0.28) * env(len(t), 0.003, 0.08) * 0.7


def trombone():
    notes = [(70, 0.42), (69, 0.42), (68, 0.42), (67, 1.3)]
    out = []
    for i, (m, d) in enumerate(notes):
        t = t_of(d)
        vib = 1 + (0.012 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.4, 0, 1) if i == 3 else 0)
        f = midi(m - 12) * vib * (1 - 0.03 * np.exp(-t / 0.05))
        raw = saw(f, t, 30)
        wah = lp(raw, 500) * (1 - np.clip(t / 0.15, 0, 1)) + lp(raw, 1700) * np.clip(t / 0.15, 0, 1)
        out.append(wah * env(len(t), 0.03, 0.08 if i < 3 else 0.5))
    return np.concatenate(out) * 0.9


def pop():
    t = t_of(0.09)
    f = 380 + 1500 * (t / 0.09) ** 0.6
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03) * 0.7


def step():
    t = t_of(0.08)
    return (lp(noise(len(t)), 900) * 0.6 + np.sin(2 * np.pi * 110 * t) * 0.5) * np.exp(-t / 0.018) * 0.5


def stomp():
    t = t_of(0.3)
    f = 50 + 70 * np.exp(-t / 0.03)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09) + lp(noise(len(t)), 600) * np.exp(-t / 0.02) * 0.4) * 0.8


def thud():
    return stomp() * 0.8


def click():
    t = t_of(0.05)
    return (np.sin(2 * np.pi * 1800 * t) + 0.5 * np.sin(2 * np.pi * 3100 * t)) * np.exp(-t / 0.008) * 0.6


def door():
    t = t_of(0.7)
    body = np.sin(2 * np.pi * 85 * t) * np.exp(-t / 0.12) + lp(noise(len(t)), 1500) * np.exp(-t / 0.04) * 0.7
    rattle = bp(noise(len(t)), 2000, 6000) * np.exp(-((t - 0.06) ** 2) / 0.002) * 0.25
    return (body + rattle) * 0.9


def knock():
    out = np.zeros(int(0.55 * SR))
    for d in (0, 0.17, 0.34):
        t = t_of(0.15)
        k = (np.sin(2 * np.pi * 210 * t) * 0.8 + np.sin(2 * np.pi * 470 * t) * 0.4) * np.exp(-t / 0.035) + bp(noise(len(t)), 1500, 5000) * np.exp(-t / 0.006) * 0.5
        place(out, k, d)
    return out * 0.9


def slide():
    t = t_of(1.6)
    f = 1500 * (400 / 1500) ** (t / 1.6)
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.01 * np.sin(2 * np.pi * 6 * t))) / SR
    return (np.sin(ph) + 0.05 * noise(len(t))) * env(len(t), 0.05, 0.2) * 0.45


def crash():
    t = t_of(1.0)
    rustle = bp(noise(len(t)), 1800, 7000) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 23 * t))) * np.exp(-t / 0.28)
    thump = np.zeros(len(t))
    place(thump, stomp(), 0)
    return rustle * 0.9 + thump * 0.9


def bonk():
    t = t_of(0.35)
    f = 700 * np.exp(-t / 0.05) + 260
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09) + np.sin(2 * np.pi * 2300 * t) * np.exp(-t / 0.02) * 0.3) * 0.9


def chime():
    out = np.zeros(int(2.2 * SR))
    for i, m in enumerate((84, 88, 91, 96, 100)):
        place(out, bell(midi(m), 1.5), i * 0.07, 0.55)
    return out


def drumroll():
    dur = 2.0
    out = np.zeros(int(dur * SR) + SR // 4)
    i = 0.0
    while i < dur:
        level = 0.25 + 0.75 * (i / dur) ** 1.5
        place(out, snare(level * 0.6, 0.05), i)
        i += 0.045
    return out


def scratch():
    t = t_of(0.55)
    rate = np.interp(t, [0, 0.12, 0.22, 0.32, 0.45, 0.55], [0.2, 1.6, -0.4, 1.2, -0.2, 0.0])
    # a record dragged back and forth: its pitch follows the hand's speed
    ph = np.cumsum(np.abs(rate)) / SR
    tone = np.sin(2 * np.pi * 420 * ph * 8) * 0.4
    grit = bp(noise(len(t)), 800, 5000) * np.abs(rate) * 0.5
    return (tone + grit) * env(len(t), 0.005, 0.05) * 0.8


def dribble():
    """A basketball on a hard floor: a low thump and the rubber's ring."""
    t = t_of(0.25)
    f = 70 + 80 * np.exp(-t / 0.012)
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.06)
    ring = bp(noise(len(t)), 900, 2200) * np.exp(-t / 0.018) * 0.35
    return (thump + ring) * 0.9


def buzzer():
    t = t_of(0.9)
    raw = np.sign(np.sin(2 * np.pi * 196 * t)) * 0.5 + saw(199, t, 20)
    return lp(raw, 2800) * env(len(t), 0.01, 0.08) * 0.5


def slam():
    """A chess piece slammed down: a wood knock, the table's thump, the pieces rattling."""
    t = t_of(0.5)
    knock_ = (np.sin(2 * np.pi * 230 * t) * 0.9 + np.sin(2 * np.pi * 520 * t) * 0.4) * np.exp(-t / 0.04)
    thump = np.sin(2 * np.pi * (60 + 60 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.12)
    rattle = bp(noise(len(t)), 2500, 7000) * np.exp(-t / 0.08) * 0.25
    return (knock_ + thump + rattle) * 0.9


def cheer():
    """A crowd's cheer: voices as narrow noise bands that swell, and claps scattered through it."""
    dur = 2.6
    n = int(dur * SR)
    t = t_of(dur)
    out = np.zeros(n)
    for f in (420, 640, 900, 1250, 1700, 2300):
        band = bp(noise(n), f * 0.85, f * 1.15)
        wobble = 0.6 + 0.4 * np.sin(2 * np.pi * (2 + RNG.uniform(0, 3)) * t + RNG.uniform(0, 6))
        out += band * wobble
    out *= np.clip(t / 0.25, 0, 1) * np.clip((dur - t) / 0.9, 0, 1)
    for _ in range(70):
        place(out, clap(RNG.uniform(0.15, 0.4)), RNG.uniform(0.1, dur - 0.4))
    return out * 0.7


def scribble():
    """A pencil scribbling: scratchy noise in quick strokes."""
    dur = 0.45
    n = int(dur * SR)
    t = t_of(dur)
    strokes = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 11 * t + np.sin(2 * np.pi * 3 * t)))
    return bp(noise(n), 2500, 8000) * strokes * env(n, 0.01, 0.05) * 0.5


def crickets():
    """Crickets in the quiet: chirps of a high tone, in threes."""
    dur = 1.6
    out = np.zeros(int(dur * SR))
    for start in (0.0, 0.55, 1.1):
        for i in range(3):
            t = t_of(0.05)
            chirp = np.sin(2 * np.pi * 4300 * t) * np.sin(np.pi * t / 0.05)
            place(out, chirp * 0.4, start + i * 0.07)
    return out


def clack():
    """A chess piece put down: a short wooden click."""
    t = t_of(0.12)
    return (np.sin(2 * np.pi * 1450 * t) * 0.6 + np.sin(2 * np.pi * 2600 * t) * 0.3) * np.exp(-t / 0.012) + bp(noise(len(t)), 2000, 6000) * np.exp(-t / 0.004) * 0.4


def gasp():
    """A room's gasp: a breathy "oh" from many voices."""
    dur = 0.8
    n = int(dur * SR)
    t = t_of(dur)
    shape = np.clip(t / 0.08, 0, 1) * np.exp(-np.maximum(0, t - 0.1) / 0.25)
    return (bp(noise(n), 500, 1100) * 0.8 + bp(noise(n), 1400, 2600) * 0.4) * shape * 1.4


def heartbeat():
    out = np.zeros(int(0.8 * SR))
    for at, lvl in ((0, 1), (0.22, 0.7)):
        t = t_of(0.25)
        place(out, np.sin(2 * np.pi * (45 + 30 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.08) * lvl, at)
    return lp(out, 200) * 1.6


def roar():
    """A big cat's roar: a low growl rising and falling, rough with noise."""
    dur = 1.5
    t = t_of(dur)
    f = 95 + 70 * np.sin(np.pi * np.clip(t / 1.2, 0, 1)) + 8 * np.sin(2 * np.pi * 23 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    growl = np.tanh(3 * (np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)))
    rough = bp(noise(len(t)), 200, 1800) * (0.6 + 0.4 * np.sin(2 * np.pi * 31 * t))
    shape = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.5, 0, 1)
    return lp(growl * 0.7 + rough * 0.8, 2500) * shape


def lightsOff():
    """A big light switch: a clunk and the hall's low thump."""
    t = t_of(0.6)
    clunk = bp(noise(len(t)), 800, 4000) * np.exp(-t / 0.01)
    thump = np.sin(2 * np.pi * (55 + 40 * np.exp(-t / 0.03)) * t) * np.exp(-t / 0.18)
    return (clunk * 0.7 + thump) * 0.9


def hit():
    """A game's hit: a bright square blip that drops."""
    t = t_of(0.18)
    f = 900 * np.exp(-t / 0.05) + 200
    return np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t / 0.05) * 0.35


def victory():
    """A short fanfare: up the major chord and a held top note."""
    out = np.zeros(int(1.6 * SR))
    for i, (m, d) in enumerate(((72, 0.14), (76, 0.14), (79, 0.14), (84, 0.8))):
        place(out, brass([midi(m)], d) * 0.6, i * 0.14)
    return out


def sting():
    """Dun, dun, DUN: three brass-and-timpani hits, the last one low and long."""
    out = np.zeros(int(2.0 * SR))
    for at, chord, d, lvl in ((0, (50, 53, 57), 0.22, 0.7), (0.3, (49, 52, 56), 0.22, 0.75), (0.6, (38, 50, 53, 56), 1.2, 1.0)):
        place(out, brass([midi(m) for m in chord], d) * lvl, at)
        place(out, timp(55, lvl * 0.8), at)
    return out


def school_bell():
    """A school bell: a hammer on a metal bell, fast, for a second and a half (not `bell`, the music's instrument)."""
    dur = 1.6
    t = t_of(dur)
    tone = sum(np.sin(2 * np.pi * f * t) * a for f, a in ((1180, 1.0), (2830, 0.5), (4410, 0.3)))
    hammer = 0.55 + 0.45 * np.sign(np.sin(2 * np.pi * 22 * t))
    return tone * hammer * env(len(t), 0.005, 0.25) * 0.35


def typing():
    """A few keys typed fast."""
    out = np.zeros(int(0.32 * SR))
    for i in range(4):
        t = t_of(0.03)
        key = bp(noise(len(t)), 1800, 6000) * np.exp(-t / 0.006) + np.sin(2 * np.pi * 380 * t) * np.exp(-t / 0.01) * 0.3
        place(out, key * RNG.uniform(0.5, 0.9), i * 0.075 + RNG.uniform(0, 0.02))
    return out


def page():
    """A page turned: a quick papery swish."""
    x = sweep_noise(0.28, 1500, 5000, 2500, 1.0)
    k = np.linspace(0, 1, len(x))
    return x * np.sin(np.pi * k) * 0.9


def plane():
    """A small plane passing over: a propeller's buzz rising and falling, with a pitch drop as it goes by."""
    dur = 3.0
    t = t_of(dur)
    f = 92 * (1 + 0.06 * np.tanh((1.3 - t) * 2.5))
    ph = 2 * np.pi * np.cumsum(f) / SR
    buzz = np.tanh(2.5 * (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.4 * np.sin(3 * ph)))
    shape = np.exp(-((t - 1.3) ** 2) / 0.9)
    return lp(buzz * 0.5 + bp(noise(len(t)), 300, 1500) * 0.25, 2200) * shape * 0.8


def rocket():
    """A rocket going by: a roar of noise swelling, sweeping down as it passes, a pop as it lands."""
    dur = 1.8
    t = t_of(dur)
    roar = sweep_noise(dur, 2400, 1400, 500, 0.8) * 1.4 + lp(noise(len(t)), 300) * 0.8
    return roar * np.clip(t / 0.25, 0, 1) * np.clip((dur - t) / 0.4, 0, 1) * 0.8


def skate():
    """A skateboard rolling on blacktop: a low rumble and the wheels' clack over the cracks."""
    dur = 1.6
    t = t_of(dur)
    out = lp(noise(len(t)), 260) * 1.6 * env(len(t), 0.1, 0.4)
    for i in range(int(dur / 0.32)):
        place(out, click() * 0.5, i * 0.32 + 0.05)
    return out


def fwump():
    """A parachute opening: a soft whump of cloth catching air."""
    t = t_of(0.5)
    body = lp(noise(len(t)), 600) * np.exp(-t / 0.12) * 1.6
    thump = np.sin(2 * np.pi * (70 + 50 * np.exp(-t / 0.04)) * t) * np.exp(-t / 0.15) * 0.8
    return (body + thump) * np.clip(t / 0.02, 0, 1)


def thunder():
    """Thunder: a crack, then a long low rumble."""
    dur = 2.6
    t = t_of(dur)
    crack = hp(noise(len(t)), 1500) * np.exp(-t / 0.05) * 0.8
    rumble = lp(noise(len(t)), 140) * (np.exp(-t / 0.9) * (1 + 0.5 * np.sin(2 * np.pi * 3 * t))) * 3.0
    return (crack + rumble) * np.clip(t / 0.01, 0, 1)


def engine():
    """A sports car: two revs, then the roar as it speeds off and away (its pitch climbing, then fading)."""
    dur = 3.2
    t = t_of(dur)
    rev = np.where(t < 1.0, 0.35 * np.abs(np.sin(np.pi * t / 0.5)) ** 2, 0.0)
    f = 55 + 140 * rev + np.where(t > 1.0, 90 * (1 - np.exp(-(t - 1.0) / 0.5)) + 25 * (t - 1.0), 0)
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = np.tanh(3 * (np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph) + 0.2 * np.sin(4 * ph)))
    shape = np.clip(t / 0.05, 0, 1) * np.where(t > 1.6, np.exp(-(t - 1.6) / 0.6), 1.0)
    return lp(tone * 0.6 + bp(noise(len(t)), 200, 2500) * 0.25, 3000) * shape * 0.9


def magic():
    """A glow: a shimmer of high bells rising, over a soft swell."""
    out = np.zeros(int(1.8 * SR))
    for i, m in enumerate((84, 88, 91, 96, 100, 103)):
        place(out, bell(midi(m), 1.0) * 0.35, i * 0.12)
    t = t_of(1.8)
    out += lp(noise(len(t)), 3000) * np.sin(np.pi * t / 1.8) * 0.08
    return out


def creak():
    """A neck turning too far: a slow, rising wooden creak."""
    dur = 0.9
    t = t_of(dur)
    f = 180 + 260 * t / dur
    clicks = np.sin(2 * np.pi * np.cumsum(38 + 20 * t) / SR) > 0.97
    body = bp(noise(len(t)), 300, 2200) * clicks * 2.0 + np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    return lp(body, 3000) * env(len(t), 0.02, 0.15)


def choir():
    """A heavenly "aaah": the choir's chord swelling in, with a bell on top."""
    out = voices([midi(m) for m in (60, 64, 67, 72)], 2.6) * 1.6
    place(out, bell(midi(96), 2.0) * 0.4, 0.1)
    return out


def snore():
    """A snore: a rough drawn-in snort, then a long whistling breath out."""
    t1 = t_of(1.0)
    rasp = np.sin(2 * np.pi * np.cumsum(38 + 8 * np.sin(2 * np.pi * 0.8 * t1)) / SR)
    snort = (lp(noise(len(t1)), 500) * 0.8 + np.tanh(4 * rasp) * 0.5) * np.sin(np.pi * t1 / 1.0) ** 1.5
    t2 = t_of(1.1)
    whistle = np.sin(2 * np.pi * np.cumsum(900 - 300 * t2) / SR) * 0.12 + bp(noise(len(t2)), 300, 1200) * 0.35
    out = np.concatenate([snort, whistle * np.sin(np.pi * t2 / 1.1)])
    return lp(out, 3000) * 0.9


def scream():
    """A crowd screaming "aaah": high wobbling voices through an "ah" vowel, falling as they run."""
    dur = 2.2
    t = t_of(dur)
    out = np.zeros(len(t))
    for i, base in enumerate((520, 610, 700, 780, 460, 880)):
        wob = 1 + 0.04 * np.sin(2 * np.pi * (6 + i * 0.7) * t + i)
        f = base * wob * (1 - 0.18 * t / dur)
        raw = saw(f, t, 18)
        voice = bp(raw, 700, 1300) * 1.4 + bp(raw, 2300, 3000) * 0.5
        out += np.roll(voice, int(i * 0.05 * SR)) * (0.7 + 0.3 * np.sin(i))
    return out * env(len(t), 0.06, 0.5) * 0.22


def glitch():
    """A glitch: short digital stutters at jumping pitches, bit-crushed."""
    out = np.zeros(int(0.9 * SR))
    rng = np.random.default_rng(11)
    at = 0.0
    while at < 0.8:
        d = rng.uniform(0.025, 0.07)
        t = t_of(d)
        f = rng.choice([220, 440, 660, 880, 1320, 1760])
        sq = np.sign(np.sin(2 * np.pi * f * t))
        place(out, np.round(sq * 4) / 4 * 0.35, at)
        at += d + rng.uniform(0.0, 0.04)
    return hp(out, 120)


def rumble():
    """Lava coming: a deep rolling rumble that swells, with bubbles popping on top."""
    dur = 4.0
    t = t_of(dur)
    low = lp(noise(len(t)), 90) * (1 + 0.4 * np.sin(2 * np.pi * 2.3 * t)) * 4.5
    roar = bp(noise(len(t)), 150, 600) * 0.5
    out = (low + roar) * np.clip(t / 1.2, 0, 1) * np.where(t > 3.2, np.exp(-(t - 3.2) / 0.4), 1.0)
    rng = np.random.default_rng(5)
    for _ in range(18):
        bt = t_of(0.08)
        f = rng.uniform(120, 320)
        place(out, np.sin(2 * np.pi * np.cumsum(f + 900 * bt) / SR) * np.exp(-bt / 0.02) * 0.4, rng.uniform(0.6, 3.6))
    return out * 0.8


def fire():
    """Shoes on fire: a whooshing roar with crackles."""
    dur = 1.6
    t = t_of(dur)
    roar = bp(noise(len(t)), 200, 1400) * (0.8 + 0.2 * np.sin(2 * np.pi * 9 * t)) * 0.9
    crack = np.zeros(len(t))
    rng = np.random.default_rng(3)
    for _ in range(26):
        ct = t_of(0.012)
        place(crack, hp(noise(len(ct)), 2500) * np.exp(-ct / 0.003) * rng.uniform(0.4, 1.0), rng.uniform(0.0, dur - 0.02))
    return (roar + crack) * env(len(t), 0.08, 0.35) * 0.6


def zip_():
    """Someone too fast to see: a short sharp whoosh, high."""
    x = sweep_noise(0.32, 900, 5200, 1400, 1.4)
    k = np.linspace(0, 1, len(x))
    return x * np.sin(np.pi * k) ** 1.2 * 0.55


def cough():
    """A fake cough: two rough bursts, a throat's noise through a low vowel."""
    out = np.zeros(int(0.7 * SR))
    for at, f0 in ((0.0, 160), (0.28, 140)):
        t = t_of(0.22)
        rasp = bp(noise(len(t)), 300, 1600) * 1.2 + np.sin(2 * np.pi * f0 * t) * 0.4
        place(out, rasp * np.exp(-t / 0.07) * np.clip(t / 0.01, 0, 1), at)
    return lp(out, 2500) * 0.8


def siren():
    """A siren: two tones by turns, a little wobble, swelling in."""
    dur = 2.4
    t = t_of(dur)
    f = np.where((t * 2.5) % 1 < 0.5, 880.0, 660.0) * (1 + 0.01 * np.sin(2 * np.pi * 6 * t))
    ph = 2 * np.pi * np.cumsum(lp(f, 30)) / SR
    tone = np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)
    return tone * np.clip(t / 0.4, 0, 1) * env(len(t), 0.01, 0.3) * 0.35


def rimshot():
    """A joke's rimshot: two quick snare taps and a cymbal."""
    out = np.zeros(int(1.4 * SR))
    place(out, snare(0.8, 0.08), 0.0)
    place(out, snare(0.9, 0.08), 0.14)
    place(out, cymbal(0.6, 1.0), 0.28)
    return out * 0.9


def yell():
    """Someone shouting with no words in it: three rough syllables, their vowels sliding."""
    out = np.zeros(int(0.6 * SR))
    for i, (f0, a, b) in enumerate(((210, 750, 1250), (235, 560, 1750), (195, 700, 1100))):
        t = t_of(0.17)
        ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.12 * np.sin(np.pi * t / 0.17) + 0.02 * np.sin(2 * np.pi * 31 * t))) / SR
        raw = sum(np.sin(k * ph) / k**0.6 for k in range(1, 22))
        x = bp(raw, a * 0.75, a * 1.3) + 0.7 * bp(raw, b * 0.8, b * 1.25)
        place(out, np.tanh(x * 0.8) * env(len(t), 0.02, 0.04), i * 0.195)
    return out * 0.7


def mute():
    """The sound switched off: a click and a note that falls away to nothing."""
    t = t_of(0.3)
    f = 620 * np.exp(-t / 0.16) + 90
    out = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.09) * 0.8
    place(out, click(), 0)
    return out


def shrink():
    """Something huge made small: a tone sliding up as it goes, its body gone out of it."""
    t = t_of(0.5)
    f = 160 * (1500 / 160) ** (t / 0.5)
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.03 * np.sin(2 * np.pi * 18 * t))) / SR
    return (np.sin(ph) + 0.4 * np.sin(2 * ph) * np.exp(-t / 0.2)) * env(len(t), 0.02, 0.12) * 0.55


def squeak():
    """A very small foot stamped."""
    t = t_of(0.06)
    f = 1900 + 900 * np.sin(np.pi * t / 0.06)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.006, 0.03) * 0.5


def snip():
    """Scissors: the blades sliding open, then shut."""
    out = np.zeros(int(0.34 * SR))
    for at, dur, lvl in ((0.0, 0.1, 0.5), (0.13, 0.09, 1.0)):
        t = t_of(dur)
        x = hp(noise(len(t)), 4200) * np.clip(t / (dur * 0.8), 0, 1) ** 2 * 0.7
        place(out, x * lvl, at)
        ring = t_of(0.12)
        place(out, (np.sin(2 * np.pi * 3900 * ring) + 0.6 * np.sin(2 * np.pi * 6100 * ring)) * np.exp(-ring / 0.02) * 0.5 * lvl, at + dur)
    return out


SFX = {"yell": yell, "mute": mute, "shrink": shrink, "squeak": squeak, "snip": snip, "rimshot": rimshot, "siren": siren, "cough": cough, "snore": snore, "scream": scream, "glitch": glitch, "rumble": rumble, "fire": fire, "zip": zip_, "creak": creak, "choir": choir, "engine": engine, "magic": magic, "plane": plane, "rocket": rocket, "skate": skate, "fwump": fwump, "thunder": thunder, "bell": school_bell, "typing": typing, "page": page, "scribble": scribble, "crickets": crickets, "clack": clack, "gasp": gasp, "heartbeat": heartbeat, "roar": roar, "lightsOff": lightsOff, "hit": hit, "victory": victory, "sting": sting, "dribble": dribble, "buzzer": buzzer, "slam": slam, "cheer": cheer, "boom": boom, "whoosh": whoosh, "boing": boing, "trombone": trombone, "pop": pop, "step": step, "stomp": stomp, "thud": thud, "click": click, "door": door, "knock": knock, "slide": slide, "crash": crash, "bonk": bonk, "chime": chime, "drumroll": drumroll, "scratch": scratch}


def swish():
    """A soft swish of air for a jump to a new place: noise swept up and away."""
    dur = 0.45
    t = t_of(dur)
    out = np.zeros(len(t))
    f = 500 + 2600 * (t / dur) ** 1.5
    for i in range(0, len(t), 480):
        seg = slice(i, min(len(t), i + 960))
        out[seg] += bp(noise(seg.stop - seg.start), f[i] * 0.8, f[i] * 1.25)[: seg.stop - seg.start] * 0.5
    return out * np.sin(np.pi * t / dur) ** 2


SFX["swish"] = swish


# The reaction marks' sounds (Director.mark): each small and quick, under the voices.


def ding():
    """A "!": a bright metal zing up into a ring."""
    t = t_of(0.7)
    f = 1500 + 1100 * np.clip(t / 0.04, 0, 1)
    zing = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.05) * 0.35
    ring = np.zeros(len(t))
    place(ring, bell(midi(98), 0.65), 0.02, 0.5)
    place(ring, bell(midi(105), 0.55), 0.03, 0.3)
    return zing + ring[: len(t)]


def huh():
    """A "?": a soft boop that slides up and wobbles."""
    t = t_of(0.32)
    f = (300 + 320 * (t / 0.32) ** 1.4) * (1 + 0.02 * np.sin(2 * np.pi * 9 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + 0.25 * np.sin(2 * ph)) * env(len(t), 0.01, 0.08) * 0.55


def vein():
    """An anger mark: a vein throbbing, three tight low pulses."""
    out = np.zeros(int(0.5 * SR))
    for i in range(3):
        t = t_of(0.09)
        f = 140 - 60 * (t / 0.09)
        burst = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * np.exp(-t / 0.035)
        place(out, burst * (0.6 - i * 0.12), i * 0.12)
    return out


def drip():
    """A sweat drop: a water plink, its pitch jumping up."""
    t = t_of(0.18)
    f = 700 + 1600 * np.clip(t / 0.025, 0, 1)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.045) * env(len(t), 0.001, 0.03) * 0.6


def twinkle():
    """Sparkles: a quick run of high bells."""
    out = np.zeros(int(1.2 * SR))
    for i, m in enumerate((100, 104, 107, 112, 107)):
        place(out, bell(midi(m), 0.6), i * 0.06, 0.28 - i * 0.03)
    return out


def aww():
    """Hearts: a warm little rise on soft bells."""
    out = np.zeros(int(1.4 * SR))
    for i, m in enumerate((79, 83, 86, 91)):
        place(out, bell(midi(m), 0.9), i * 0.1, 0.32)
    return out


def bulb():
    """An idea: a clear ding with its fifth."""
    out = np.zeros(int(1.3 * SR))
    place(out, bell(midi(91), 1.1), 0, 0.55)
    place(out, bell(midi(98), 1.0), 0.05, 0.4)
    place(out, pop(), 0, 0.3)
    return out


def tweet():
    """Dizzy: little birds going round, quick high chirps."""
    out = np.zeros(int(1.1 * SR))
    for i in range(6):
        t = t_of(0.07)
        f = 3200 + 900 * np.sin(2 * np.pi * 40 * t) - 1200 * (t / 0.07)
        place(out, np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.004, 0.02) * 0.22, i * 0.16 + (i % 2) * 0.05)
    return out


def gloom():
    """Gloom: a low muted fall, dun... dun."""
    out = np.zeros(int(1.5 * SR))
    for i, m in enumerate((50, 46)):
        t = t_of(0.6)
        f = midi(m) * (1 - 0.04 * t)
        tone = lp(saw(f, t, 12), 500) * np.exp(-t / 0.35) * env(len(t), 0.02, 0.1)
        place(out, tone * 0.55, i * 0.45)
    return out


SFX["ding"] = ding
SFX["huh"] = huh
SFX["vein"] = vein
SFX["drip"] = drip
SFX["twinkle"] = twinkle
SFX["aww"] = aww
SFX["bulb"] = bulb
SFX["tweet"] = tweet
SFX["gloom"] = gloom


def smack():
    """A cartoon hit: a deep thump under a sharp crack and a short ring of air."""
    t = t_of(0.5)
    f = 48 + 110 * np.exp(-t / 0.025)
    thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12)
    crack = hp(noise(len(t)), 1800) * np.exp(-t / 0.012)
    air = bp(noise(len(t)), 500, 2500) * np.exp(-t / 0.09) * 0.25
    return np.tanh(1.6 * (thump * 0.9 + crack * 0.8 + air)) * 0.8


SFX["smack"] = smack


def toll():
    """A great tower bell: a low strike, its hum and its partials ringing out a long time."""
    dur = 4.0
    t = t_of(dur)
    f = midi(43)
    out = np.zeros(len(t))
    # a bell's partials: the hum an octave down, the prime, a minor third, the fifth, the nominal an octave up
    for ratio, level, decay in ((0.5, 0.5, 2.6), (1.0, 0.7, 1.8), (1.2, 0.35, 1.2), (1.5, 0.25, 1.0), (2.0, 0.4, 0.9), (2.74, 0.15, 0.5)):
        out += np.sin(2 * np.pi * f * ratio * t + ratio) * level * np.exp(-t / decay)
    strike = lp(noise(len(t)), 2500) * np.exp(-t / 0.02) * 0.5
    return np.tanh((out + strike) * 0.7) * env(len(t), 0.002, 0.3) * 0.8


SFX["toll"] = toll


def fizzle():
    """A spell that fizzles: a hiss of steam that sputters, with a little deflating whistle down."""
    dur = 0.9
    t = t_of(dur)
    hiss = hp(noise(len(t)), 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * 23 * t) ** 2) * np.exp(-t / 0.35) * 0.45
    f = 900 * np.exp(-t / 0.3) + 180
    whistle = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.25) * 0.25
    return (hiss + whistle) * env(len(t), 0.005, 0.15)


SFX["fizzle"] = fizzle


def splash():
    """A great deal of water landing: a slap, a roar of spray, the drops after."""
    t = t_of(1.5)
    slap = lp(noise(len(t)), 500) * np.exp(-t / 0.12) * 1.3
    spray = bp(noise(len(t)), 700, 6500) * np.clip(t / 0.03, 0, 1) * np.exp(-t / 0.38) * 0.8
    out = slap + spray
    for i in range(14):
        d = t_of(0.07)
        f = 700 + 90 * ((i * 7) % 11)
        place(out, np.sin(2 * np.pi * np.cumsum(f * (1 + 2.5 * d / 0.07)) / SR) * np.exp(-d / 0.02) * 0.14, 0.45 + 0.07 * i)
    return out * env(len(out), 0.004, 0.3)


def bubbles():
    """Bubbles going up under water: small round blips, each sliding higher."""
    out = np.zeros(int(0.9 * SR))
    for i in range(11):
        d = t_of(0.075)
        f = 260 + 70 * ((i * 5) % 7) + 22 * i
        place(out, np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * d / 0.075)) / SR) * np.sin(np.pi * d / 0.075) * 0.5, 0.02 + 0.071 * i + 0.012 * (i % 3))
    return out


SFX["splash"] = splash
SFX["bubbles"] = bubbles


# ---- each place's background sound (`AirKind`, src/shorts/short.ts): made for the stretch it lasts, at a set level


def _slow(rng, n, hz):
    """A slow random swell in [0, 1], `hz` its rate."""
    return np.clip(lp(rng.uniform(-1, 1, n), hz) * 6 + 0.5, 0, 1)


def _murmur(rng, n, voices, lo=240, hi=820):
    """People talking low, far off: narrow bands of noise in a voice's range, each rising and falling like speech."""
    out = np.zeros(n)
    for _ in range(voices):
        f = rng.uniform(lo, hi)
        band = bp(rng.uniform(-1, 1, n), f * 0.8, f * 1.5)
        out += band * _slow(rng, n, rng.uniform(2.5, 5.0)) ** 2
    return out


def _chirps(rng, dur, every, lo, hi, length=0.07, count=(2, 4)):
    """Birds: little rising whistles in twos to fours, now and then."""
    out = np.zeros(int(dur * SR))
    t = rng.uniform(0, every)
    while t < dur:
        f0 = rng.uniform(lo, hi)
        for k in range(int(rng.integers(count[0], count[1] + 1))):
            tt = t_of(length)
            f = f0 * (1 + 0.5 * tt / length)
            ph = 2 * np.pi * np.cumsum(f) / SR
            place(out, np.sin(ph) * np.sin(np.pi * tt / length) * 0.5, t + k * (length + 0.04))
        t += rng.uniform(every * 0.5, every * 1.5)
    return out


def _ticks(rng, dur, every, hz=1500, length=0.03, level=0.4):
    """Short taps scattered through it: footsteps down a hall, drips, raindrops."""
    out = np.zeros(int(dur * SR))
    t = rng.uniform(0, every)
    while t < dur:
        tt = t_of(length)
        place(out, hp(rng.uniform(-1, 1, len(tt)), hz) * np.exp(-tt / (length / 4)) * level, t)
        t += rng.uniform(every * 0.4, every * 1.6)
    return out


def air_bed(kind, dur):
    """`dur` seconds of a place's background sound, the same each time for the same place and length."""
    # seeded by the place's name: the same bed every mix
    rng = np.random.default_rng(sum(map(ord, kind)) * 7919)
    n = int(dur * SR)
    t = np.arange(n) / SR
    hum = lambda f: np.sin(2 * np.pi * f * t)
    if kind == "none" or n <= 0:
        return np.zeros(max(n, 0)), 0
    if kind == "room":
        x, level = lp(rng.uniform(-1, 1, n), 300) + 0.03 * hum(60), 0.012
    elif kind == "class":
        x, level = lp(rng.uniform(-1, 1, n), 300) * 0.5 + _murmur(rng, n, 7), 0.028
    elif kind == "hall":
        x = _murmur(rng, n, 5) + _ticks(rng, dur, 0.8, 1200, 0.04, 0.5)
        x, level = reverb(x, 0.6, 1.8), 0.028
    elif kind == "outdoor":
        breeze = lp(rng.uniform(-1, 1, n), 500) * (0.5 + 0.5 * _slow(rng, n, 0.3))
        x, level = breeze + _chirps(rng, dur, 1.4, 2600, 4200) * 0.6, 0.03
    elif kind == "city":
        cars = np.zeros(n)
        at = rng.uniform(0, 2)
        while at < dur:
            m = int(2.6 * SR)
            tt = np.arange(m) / SR
            cars[int(at * SR) : int(at * SR) + m] += (bp(rng.uniform(-1, 1, m), 120, 900) * np.sin(np.pi * tt / 2.6) ** 2)[: max(0, min(m, n - int(at * SR)))]
            at += rng.uniform(1.6, 3.6)
        x, level = lp(rng.uniform(-1, 1, n), 180) * 0.8 + cars, 0.034
    elif kind == "night":
        crick = np.zeros(n)
        for f, rate in ((4300, 0.9), (3900, 1.3)):
            pulse = (np.sin(2 * np.pi * 30 * t) > 0) * (np.sin(2 * np.pi * rate * t + rng.uniform(0, 6)) > 0.3)
            crick += np.sin(2 * np.pi * f * t) * pulse * 0.25
        x, level = crick + lp(rng.uniform(-1, 1, n), 300) * 0.4, 0.02
    elif kind in ("rain", "storm"):
        rain = hp(rng.uniform(-1, 1, n), 1200) * 0.6 + _ticks(rng, dur, 0.05, 2500, 0.01, 0.6)
        if kind == "storm":
            rain += bp(rng.uniform(-1, 1, n), 200, 800) * (0.4 + 0.8 * _slow(rng, n, 0.25))
        x, level = rain, 0.04 if kind == "rain" else 0.05
    elif kind == "sea":
        swell = 0.25 + 0.75 * np.sin(np.pi * t / 6.0) ** 2
        x, level = lp(rng.uniform(-1, 1, n), 700) * swell + hp(rng.uniform(-1, 1, n), 3000) * swell**3 * 0.3, 0.04
    elif kind == "crowd":
        x, level = _murmur(rng, n, 14, 200, 1300) + _ticks(rng, dur, 0.25, 1800, 0.02, 0.25), 0.04
    elif kind == "hum":
        x, level = lp(rng.uniform(-1, 1, n), 150) + 0.2 * hum(120) + 0.1 * hum(240), 0.016
    elif kind == "cave":
        drips = np.zeros(n)
        at = rng.uniform(0, 1.5)
        while at < dur:
            tt = t_of(0.25)
            place(drips, np.sin(2 * np.pi * rng.uniform(1100, 1800) * tt) * np.exp(-tt / 0.05), at)
            at += rng.uniform(0.9, 2.4)
        x, level = lp(rng.uniform(-1, 1, n), 120) + reverb(drips, 0.5, 1.5) * 0.6, 0.02
    else:
        return air_bed("room", dur)
    rms = np.sqrt(np.mean(x**2)) + 1e-9
    return x / rms, level


def burp():
    """Something very big that has eaten too fast: a low rattle that opens up, slides and stops."""
    t = t_of(0.75)
    f = 78 + 34 * np.sin(np.pi * t / 0.75) - 22 * t
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.05 * np.sin(2 * np.pi * 13 * t))) / SR
    raw = sum(np.sin(k * ph) / k**0.7 for k in range(1, 26)) * (0.72 + 0.28 * np.sin(2 * np.pi * 27 * t))
    x = bp(raw, 230, 620) + 0.6 * bp(raw, 700, 1300) * np.clip(t / 0.3, 0, 1) + 0.5 * lp(raw, 160)
    return np.tanh(x * 0.6) * env(len(t), 0.03, 0.12)


SFX["burp"] = burp


def crack():
    """Something giving way: a sharp snap, then two or three smaller ones running on from it."""
    out = np.zeros(int(0.45 * SR))
    for at, level, hz in ((0.0, 1.0, 1900), (0.05, 0.5, 2600), (0.11, 0.65, 2200), (0.2, 0.3, 3100)):
        t = t_of(0.12)
        snap = hp(noise(len(t)), hz * 0.6) * np.exp(-t / 0.006) + np.sin(2 * np.pi * hz * t) * np.exp(-t / 0.012) * 0.4
        place(out, snap * level, at)
    return out * 0.8


def shatter():
    """China or glass going to pieces: a hard hit, a burst of splinters, and bits still ringing as they land."""
    rng = np.random.default_rng(12)
    out = np.zeros(int(1.3 * SR))
    t = t_of(0.4)
    place(out, hp(noise(len(t)), 2200) * np.exp(-t / 0.05) * 0.8 + np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.03) * 0.5, 0)
    for _ in range(34):
        # each splinter a short bright ring, thinning out as they settle
        at = rng.exponential(0.2)
        if at > 1.0:
            continue
        t = t_of(0.22)
        f = rng.uniform(2400, 7200)
        ring = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 1.52 * t)
        place(out, ring * np.exp(-t / rng.uniform(0.02, 0.06)) * 0.22 * (1 - 0.6 * at), at)
    return np.tanh(out * 1.2) * 0.8


SFX["crack"] = crack
SFX["shatter"] = shatter


def reverb(x, wet=0.16, length=1.1):
    t = t_of(length)
    ir = lp(noise(len(t)), 5000) * np.exp(-t / (length / 5))
    ir /= np.sqrt(np.sum(ir**2))
    return x + fftconvolve(x, ir)[: len(x)] * wet


def song(path):
    """A music file of the owner's own, as loud as the tracks made here."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x * 0.37 / max(1e-6, np.sqrt(np.mean(x**2)))


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    tl = json.load(open(sys.argv[1], encoding="utf-8"))
    voice_dir, out_path = sys.argv[2], sys.argv[3]
    n = int((tl["dur"] + 0.5) * SR)
    voice, music, fx = np.zeros(n), np.zeros(n), np.zeros(n)
    for v in tl["voices"]:
        x, sr = sf.read(os.path.join(voice_dir, f"{v['id']}.wav"), dtype="float64")
        if x.ndim > 1:
            x = x.mean(axis=1)
        x = resample_poly(x, SR, sr) if sr != SR else x
        place(voice, x / max(1e-6, np.max(np.abs(x))) * 0.8, v["at"])
    made = {}
    for c in tl["sounds"]:
        if c["name"] not in SFX:
            print(f"unknown sound {c['name']}, skipped")
            continue
        made.setdefault(c["name"], SFX[c["name"]]())
        place(fx, made[c["name"]], c["at"], c.get("vol") or 0.7)
    loops = {}
    cues = tl["music"]
    for i, c in enumerate(cues):
        end = cues[i + 1]["at"] if i + 1 < len(cues) else tl["dur"] + 0.5
        if c["track"] == "none":
            continue
        if c["track"] not in loops:
            if c["track"] in TRACKS:
                fn, g = TRACKS[c["track"]]
                loops[c["track"]] = fn() * g
            else:
                loops[c["track"]] = song(c["track"])
        loop = loops[c["track"]] * (c.get("vol") or 1.0)
        span = int((end - c["at"]) * SR) + int(0.3 * SR)
        x = np.tile(loop, span // len(loop) + 1)[:span]
        # in quickly, out over the next cue's first moment
        x *= env(len(x), 0.04, 0.3)
        place(music, x, c["at"])
    # each place's background sound, crossfaded from shot to shot
    air = np.zeros(n)
    beds = tl.get("air", [])
    for i, b in enumerate(beds):
        end = beds[i + 1]["at"] if i + 1 < len(beds) else tl["dur"] + 0.5
        x, level = air_bed(b["kind"], end - b["at"] + 0.3)
        if len(x):
            place(air, x * level * env(len(x), 0.25, 0.3), b["at"])
    music = reverb(music, 0.18)
    fx = reverb(fx, 0.1, 0.8)
    # the music ducks under the voices
    level = np.abs(voice)
    a, r = np.exp(-1 / (0.02 * SR)), np.exp(-1 / (0.3 * SR))
    follow = lfilter([1 - r], [1, -r], level)
    follow = np.maximum(follow, lfilter([1 - a], [1, -a], level))
    duck = 1 - 0.45 * np.clip(follow / 0.12, 0, 1)
    # the place's sound dips a little under the voices, less than the music does
    mix = voice * 1.0 + music * 0.22 * duck + fx * 0.55 + air * (1 - 0.35 * np.clip(follow / 0.12, 0, 1))
    mix = np.tanh(mix * 1.1) / 1.1
    stereo = np.stack([mix, mix], axis=1)
    sf.write(out_path, stereo.astype(np.float32), SR, subtype="FLOAT")
    peak = 20 * np.log10(np.max(np.abs(mix)) + 1e-9)
    print(f"{out_path} · {len(mix) / SR:.1f} s · peak {peak:.1f} dB · {len(tl['voices'])} lines, {len(tl['sounds'])} sounds, {len(cues)} music cues, {len(beds)} places")


if __name__ == "__main__":
    main()
