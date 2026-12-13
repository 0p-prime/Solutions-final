"""Pure-numpy texture generators shared by katana_hero.py and katana_game.py (original hamon)."""
import numpy as np

pi = np.pi


def _filt(W, H, sx, sy, seed):
    r = np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32)
    fy = np.fft.fftfreq(H)[:, None]
    fx = np.fft.fftfreq(W)[None, :]
    g = np.exp(-2 * (pi ** 2) * ((fx * sx) ** 2 + (fy * sy) ** 2))
    o = np.fft.ifft2(np.fft.fft2(r) * g).real
    return (o / (o.std() + 1e-9)).astype(np.float32)


def hamon_arrays(L, W=6144, H=384):
    """u = along blade (0..L m), v = distance from edge (0..36 mm).
    returns dict M (hardened-steel mask), nie (cloud), ashi, utsuri; arrays shape (H, W)."""
    rng = np.random.default_rng(20271)
    s_mm = (np.arange(W) + 0.5) / W * L * 1000.0
    d_mm = (np.arange(H) + 0.5) / H * 36.0
    sc = W / 6144.0                       # filter lengths are in pixels at 6144 wide

    def filt(sx, sy, seed):
        return _filt(W, H, sx * sc, sy * (H / 384.0), seed)
    b = 5.6 + 1.2 * np.sin(2 * pi * s_mm / 210 + 0.6) + 0.8 * np.sin(2 * pi * s_mm / 97 + 2.0)
    c = 12.0
    pts = []
    while c < L * 1000 - 10:
        sp = rng.uniform(13, 27)
        h = rng.uniform(1.2, 4.6)
        w = sp * rng.uniform(0.28, 0.42)
        kind = rng.uniform()
        pts.append((c, h, w, 1.5 if kind < 0.7 else 1.05))
        c += sp
    bumps = np.zeros(W, np.float32)
    for (c0, h, w, p) in pts:
        bumps = np.maximum(bumps, h * np.exp(-(np.abs(s_mm - c0) / w) ** p))
    b = np.maximum(b + bumps, 3.2)
    warp = 0.9 * filt(14, 5, 1) + 0.35 * filt(4, 2, 2)
    soft = 0.30
    dd = d_mm[:, None]
    M = 1.0 / (1.0 + np.exp(-((b[None, :] + warp) - dd) / soft))
    ash = filt(2.5, 80, 3)
    band = np.exp(-((dd - (b[None, :] - 1.8)) / 2.2) ** 2)
    ashm = np.clip((ash - 1.2) * 1.5, 0, 1) * band
    M = np.clip(M + 0.55 * ashm, 0, 1)
    nie = np.clip(0.5 + 0.35 * filt(7, 4, 4) + 0.25 * filt(2, 2, 5), 0, 1)
    sparkle = np.clip(0.5 + 0.5 * filt(1.2, 1.2, 6), 0, 1)
    utsuri = np.exp(-((dd - (b[None, :] + 8.0)) / 2.6) ** 2) * np.clip(0.5 + 0.5 * filt(10, 4, 7), 0, 1) * 0.7
    return dict(M=M, cloud=nie * 0.7 + sparkle * 0.3, ashi=ashm, utsuri=utsuri)


def scratch_array(W=4096, H=256):
    """long thin polish scratches along u (0..1 intensity)."""
    a = np.zeros((H, W), np.float32)
    for k, (sx, sy, seed, thr, amp) in enumerate(((220, 0.55, 11, 1.7, 1.0), (90, 0.45, 12, 1.9, 0.7),
                                                   (400, 0.9, 13, 1.5, 0.5))):
        n = _filt(W, H, sx * W / 4096.0, sy * H / 256.0, seed)
        a = np.maximum(a, np.clip((n - thr) * 1.2, 0, 1) * amp)
    return a
