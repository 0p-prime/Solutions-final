"""Synthesise the site's sounds (docs/04 "Sound design") as original, procedural audio.

Run with any Python that has numpy + scipy, e.g. the world pipeline venv:
    world/.venv/Scripts/python scripts/audio/make_sounds.py
Writes mono 16-bit WAV files to public/audio/. Deterministic (fixed seed), so the files
are reproducible and owe nothing to third-party recordings (logged in CREDITS.md).
"""
import pathlib, wave
import numpy as np
from scipy.signal import butter, sosfilt

OUT = pathlib.Path(__file__).resolve().parents[2] / "public" / "audio"
OUT.mkdir(parents=True, exist_ok=True)
RNG = np.random.default_rng(2027)


def bp(x, lo, hi, sr, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=sr, output="sos"), x)


def lp(x, f, sr, order=2):
    return sosfilt(butter(order, f, btype="low", fs=sr, output="sos"), x)


def hp(x, f, sr, order=2):
    return sosfilt(butter(order, f, btype="high", fs=sr, output="sos"), x)


def env(n, a, d, sr, curve=4.0):
    """Attack (s) then exponential-ish decay over the rest."""
    t = np.arange(n) / sr; e = np.minimum(t / max(a, 1e-4), 1.0)
    tail = np.clip((t - a) / max(d, 1e-4), 0, 1)
    return e * (1 - tail) ** curve


def fade(x, sr, fin=0.005, fout=0.02):
    n = len(x); i = int(fin * sr); o = int(fout * sr)
    x[:i] *= np.linspace(0, 1, i); x[n - o:] *= np.linspace(1, 0, o); return x


def save(name, x, sr, peak=0.85):
    x = x / (np.max(np.abs(x)) + 1e-9) * peak
    data = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(data.tobytes())
    print(f"{name}.wav {len(data) / sr:.2f}s {(OUT / f'{name}.wav').stat().st_size / 1024:.0f} KB")


def ambient():
    """Wind with gusts over a distant, empty-city hum. 12 s seamless loop at 11025 Hz."""
    sr, dur, xf = 11025, 12.0, 1.5
    n = int((dur + xf) * sr); t = np.arange(n) / sr
    noise = RNG.standard_normal(n)
    gust = 0.55 + 0.45 * np.sin(2 * np.pi * t / 6.5 + 0.7) * np.sin(2 * np.pi * t / 2.9)
    wind = bp(noise, 180, 900, sr) * gust + 0.5 * bp(noise, 900, 2400, sr) * gust ** 2
    hum = (np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 110.4 * t) + 0.25 * np.sin(2 * np.pi * 165.2 * t))
    hum = hum * (0.7 + 0.3 * np.sin(2 * np.pi * t / 4.0)) + 0.6 * lp(RNG.standard_normal(n), 120, sr)
    x = 0.8 * wind / np.std(wind) + 0.25 * hum / np.std(hum)
    m = int(dur * sr); k = int(xf * sr)
    loop = x[:m].copy(); ramp = np.linspace(0, 1, k)
    loop[:k] = loop[:k] * ramp + x[m:m + k] * (1 - ramp)               # seamless wrap
    save("ambient", loop, sr, peak=0.6)


def draw():
    """Katana draw: a rising metallic scrape that ends in a ring. 0.9 s."""
    sr = 22050; n = int(0.9 * sr); t = np.arange(n) / sr
    noise = RNG.standard_normal(n)
    sweep = np.interp(t, [0, 0.7, 0.9], [1800, 5200, 5600])
    ph = 2 * np.pi * np.cumsum(sweep) / sr                                # rising pitch, no block edges
    band = bp(noise, 1500, 7500, sr)
    scrape = band * (0.55 + 0.45 * np.sin(ph)) + 0.35 * np.sin(ph) * bp(noise, 200, 1200, sr)
    scrape *= np.clip(t / 0.08, 0, 1) * np.clip((0.78 - t) / 0.1, 0, 1)
    ring = sum(a * np.sin(2 * np.pi * f * t) for f, a in ((2630, 1), (3410, .6), (5120, .35), (7900, .2)))
    ring *= np.clip((t - 0.7) / 0.01, 0, 1) * np.exp(-np.clip(t - 0.7, 0, None) * 9)
    save("draw", fade(scrape / np.std(scrape) + 1.6 * ring, sr), sr)


def slash():
    """One fast cut: a short whoosh with a bright 'shing'. 0.45 s."""
    sr = 22050; n = int(0.45 * sr); t = np.arange(n) / sr
    noise = RNG.standard_normal(n)
    whoosh = hp(noise, 1200, sr) * np.exp(-((t - 0.06) / 0.045) ** 2)
    whoosh += 0.6 * bp(noise, 300, 1400, sr) * np.exp(-((t - 0.09) / 0.07) ** 2)
    shing = sum(a * np.sin(2 * np.pi * f * t) for f, a in ((3950, 1), (6120, .7), (8800, .4)))
    shing *= np.clip((t - 0.05) / 0.004, 0, 1) * np.exp(-np.clip(t - 0.05, 0, None) * 14)
    save("slash", fade(whoosh / np.std(whoosh) + 0.9 * shing, sr), sr)


def flip():
    """Card flip: a soft paper flick. 0.14 s."""
    sr = 22050; n = int(0.14 * sr); t = np.arange(n) / sr
    x = bp(RNG.standard_normal(n), 1500, 6000, sr) * env(n, 0.004, 0.11, sr, 3)
    x += 0.5 * bp(RNG.standard_normal(n), 300, 900, sr) * env(n, 0.002, 0.04, sr, 4)
    save("flip", fade(x, sr, fout=0.01), sr, peak=0.6)


def tick():
    """UI tick: a tiny wooden click. 0.05 s."""
    sr = 22050; n = int(0.05 * sr); t = np.arange(n) / sr
    x = np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 140) + 0.4 * np.sin(2 * np.pi * 3100 * t) * np.exp(-t * 220)
    save("tick", fade(x, sr, fin=0.0005, fout=0.005), sr, peak=0.45)


def start():
    """GAME START sting: a deep drum hit, then a long blade ring. 1.4 s."""
    sr = 22050; n = int(1.4 * sr); t = np.arange(n) / sr
    f0 = 58 * (1 + 1.2 * np.exp(-t * 30)); ph = 2 * np.pi * np.cumsum(f0) / sr
    drum = np.sin(ph) * np.exp(-t * 4.5) + 0.4 * lp(RNG.standard_normal(n), 400, sr) * np.exp(-t * 25)
    ring = sum(a * np.sin(2 * np.pi * f * t + p) for f, a, p in ((1318, .6, 0), (1975, .5, 1), (2637, .3, 2), (3951, .2, 3)))
    ring *= np.clip((t - 0.12) / 0.02, 0, 1) * np.exp(-np.clip(t - 0.12, 0, None) * 2.6)
    save("start", fade(drum + 0.5 * ring, sr, fout=0.1), sr)


if __name__ == "__main__":
    for f in (ambient, draw, slash, flip, tick, start): f()
