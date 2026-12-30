"""
A story short's voices (src/shorts): every line of a short spoken by Kokoro-82M (Apache-2.0), an open
text-to-speech model, one WAV a line, and when each word of it is heard, for the captions.

    <kokoro>/venv/bin/python -I scripts/shorts/voice.py <lines.json> <out dir> <voiced.json> [--kokoro <dir>]

lines.json is `npm run short -- lines <id>`'s list: id, voice, lang, speed, text (the caption), say (what is spoken,
where the caption's spelling reads wrong aloud), pitch (semitones up: a child's voice from an adult one) and whisper.
The model is fetched by scripts/shorts/kokoro.ts.

Kokoro gives no word times, so they are worked out from the sound: the line's pauses (quiet stretches) are matched to
its punctuation in order, which splits it into clauses heard exactly; within a clause each word takes a share of the
time by its count of phonemes. A caption is a word at a time, so a word a few hundredths off never shows.
"""

import json
import os
import re
import sys

import numpy as np
import soundfile as sf

HOP = 0.01
MIN_PAUSE = 0.06
EDGE = 0.03


def args():
    a = sys.argv[1:]
    kdir = os.environ.get("KOKORO_DIR", os.path.expanduser("~/.cache/shorts-kokoro"))
    if "--kokoro" in a:
        i = a.index("--kokoro")
        kdir = a[i + 1]
        del a[i : i + 2]
    if len(a) != 3:
        sys.exit(__doc__)
    return a[0], a[1], a[2], kdir


def frames_rms(x, sr):
    hop = int(sr * HOP)
    win = hop * 2
    n = max(1, (len(x) - win) // hop + 1)
    return np.array([np.sqrt(np.mean(x[i * hop : i * hop + win] ** 2)) for i in range(n)])


def quiet_runs(loud, lo, hi):
    """Runs of quiet frames between frame lo and hi, as (start, end) frame pairs."""
    runs, start = [], None
    for i in range(lo, hi):
        if not loud[i]:
            start = i if start is None else start
        elif start is not None:
            runs.append((start, i))
            start = None
    if start is not None:
        runs.append((start, hi))
    return runs


def match_pauses(breaks, pauses, weights, first, last):
    """
    The pauses that are the punctuation's, as (break, pause) pairs in order: each break is expected where its share of the line's phonemes
    falls, and the match scores a pause by its length less its distance from there (a stop inside a word is short
    and in the wrong place). The best in-order match of breaks to pauses, by dynamic programming. A break may go
    without a pause and a pause without a break: a comma read straight through leaves the line's one real pause to
    the full stop it belongs to, rather than the first break taking it.
    """
    if not breaks or not pauses:
        return []
    total = float(sum(weights))
    span = last - first
    expect = [first + span * sum(weights[: b + 1]) / total for b in breaks]
    n, m = len(breaks), len(pauses)
    best = [[0.0] * (m + 1) for _ in range(n + 1)]
    # how each cell was reached: 1 the pause left out, 2 the break left out, 3 the two matched
    how = [[0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            s, e = pauses[j - 1]
            score = (e - s) - 0.6 * abs((s + e) / 2 - expect[i - 1])
            best[i][j], how[i][j] = max((best[i][j - 1], 1), (best[i - 1][j], 2), (best[i - 1][j - 1] + score, 3))
    out, i, j = [], n, m
    while i > 0 and j > 0:
        if how[i][j] == 3:
            out.append((breaks[i - 1], pauses[j - 1]))
            i, j = i - 1, j - 1
        elif how[i][j] == 1:
            j -= 1
        else:
            i -= 1
    return sorted(out)


def word_times(k, text, lang, audio, sr):
    rms = frames_rms(audio, sr)
    loud = rms > max(rms.max() * 0.06, 1e-4)
    idx = np.nonzero(loud)[0]
    first, last = (int(idx[0]), int(idx[-1]) + 1) if len(idx) else (0, len(rms))
    words = text.split()
    breaks = [i for i, w in enumerate(words[:-1]) if re.search(r"[,.!?;:…]$", w)]
    pauses = [r for r in quiet_runs(loud, first, last) if (r[1] - r[0]) * HOP >= MIN_PAUSE]
    weights = [len(k.tokenizer.phonemize(re.sub(r"[^\w'-]", "", w) or w, lang)) + 2 for w in words]
    chosen = match_pauses(breaks, pauses, weights, first, last)
    spans, groups, at, w0 = [], [], first, 0
    for b, p in chosen:
        spans.append((at, p[0]))
        groups.append(words[w0 : b + 1])
        at, w0 = p[1], b + 1
    spans.append((at, last))
    groups.append(words[w0:])
    out = []
    for (s, e), group in zip(spans, groups):
        weights = [len(k.tokenizer.phonemize(re.sub(r"[^\w'-]", "", w) or w, lang)) + 2 for w in group]
        total = float(sum(weights))
        t = s * HOP
        span = (e - s) * HOP
        for w, wt in zip(group, weights):
            d = span * wt / total
            out.append({"w": w, "t": round(t, 3), "e": round(t + d, 3)})
            t += d
    return out, first * HOP, last * HOP


def whispered(x, sr):
    """
    The same voice in a whisper: each moment's vocal shape (its linear prediction, the throat and mouth) kept, and the
    hum of the vocal cords through it swapped for breath, with a little of the voice left under for the words to hold.
    """
    from scipy.linalg import solve_toeplitz
    from scipy.signal import butter, lfilter, sosfilt

    n, hop, order = int(sr * 0.03), int(sr * 0.0075), 22
    win = np.hanning(n)
    breath = np.random.default_rng(7).standard_normal(len(x) + n)
    out = np.zeros(len(x) + n)
    pad = np.concatenate([x, np.zeros(n)])
    for i in range(0, len(x), hop):
        f = pad[i : i + n] * win
        r = np.correlate(f, f, "full")[n - 1 : n + order]
        if r[0] < 1e-6:
            continue
        r[0] *= 1.0005
        a = solve_toeplitz(r[:-1], r[1:])
        gain = np.sqrt(max(r[0] - np.dot(a, r[1:]), 0) / n)
        out[i : i + n] += lfilter([gain], np.concatenate([[1], -a]), breath[i : i + n]) * win
    out = sosfilt(butter(2, 350, "highpass", fs=sr, output="sos"), out[: len(x)])
    out *= np.sqrt(np.mean(x**2)) / max(1e-9, np.sqrt(np.mean(out**2)))
    return (out + 0.18 * x).astype(np.float32)


def main():
    lines_path, out_dir, voiced_path, kdir = args()
    from kokoro_onnx import Kokoro

    k = Kokoro(os.path.join(kdir, "kokoro-q8.onnx"), os.path.join(kdir, "voices.npz"))
    os.makedirs(out_dir, exist_ok=True)
    voiced = {}
    for line in json.load(open(lines_path, encoding="utf-8")):
        spoken = line.get("say") or line["text"]
        # a child's voice: spoken slower, then played faster by the same ratio, so it is higher and as quick as asked
        ratio = 2 ** (line.get("pitch", 0) / 12)
        audio, sr = k.create(spoken, voice=line["voice"], speed=line.get("speed", 1.0) / ratio, lang=line["lang"])
        audio = audio.astype(np.float32)
        if ratio != 1:
            from fractions import Fraction

            from scipy.signal import resample_poly

            f = Fraction(ratio).limit_denominator(64)
            audio = resample_poly(audio, f.denominator, f.numerator).astype(np.float32)
        if line.get("say"):
            # the caption's words spread over the spoken sound by their letters
            words, a, b = word_times(k, spoken, line["lang"], audio, sr)
            shown = line["text"].split()
            letters = [len(w) + 1 for w in shown]
            t, span = words[0]["t"], words[-1]["e"] - words[0]["t"]
            words = []
            for w, n in zip(shown, letters):
                d = span * n / sum(letters)
                words.append({"w": w, "t": round(t, 3), "e": round(t + d, 3)})
                t += d
        else:
            words, a, b = word_times(k, line["text"], line["lang"], audio, sr)
        # trimmed to the speech with a breath of room each side; every time from the trimmed start
        a0 = max(0.0, a - EDGE)
        b0 = min(len(audio) / sr, b + EDGE)
        clip = audio[int(a0 * sr) : int(b0 * sr)]
        # after its words are timed: the pauses are found in the voice, not in the breath
        if line.get("whisper"):
            clip = whispered(clip, sr)
        for w in words:
            w["t"] = round(w["t"] - a0, 3)
            w["e"] = round(w["e"] - a0, 3)
        sf.write(os.path.join(out_dir, f"{line['id']}.wav"), clip, sr)
        voiced[line["id"]] = {"dur": round(len(clip) / sr, 3), "words": words}
        print(f"{line['id']:>4} {line['voice']:<10} {len(clip) / sr:5.2f} s  {line['text']}")
    with open(voiced_path, "w", encoding="utf-8") as f:
        json.dump(voiced, f, indent=1)
    print(f"{len(voiced)} lines, {sum(v['dur'] for v in voiced.values()):.1f} s of speech -> {voiced_path}")


if __name__ == "__main__":
    main()
