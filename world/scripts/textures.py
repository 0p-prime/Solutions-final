"""Procedural PBR texture atlases (facade cells, outer macro atlas, signs, ground tiles). Writes PNGs to data/tex/."""
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter
from common import *
TEX = PROC.parent / "tex"; TEX.mkdir(exist_ok=True)
CELL = 128; S = 256
COLS = 16
GROUPS = 12                    # 8 wall styles + 4 shopfront styles, 32 cells each
ROWS = GROUPS * 2
AMBER = np.array([255, 160, 82]) / 255; WARM = np.array([255, 210, 150]) / 255; COOL = np.array([170, 205, 255]) / 255
STATE = {"dark": (0, 8), "amber": (8, 16), "cool": (16, 22), "white": (22, 26), "curtain": (26, 32)}

class Cv:
    def __init__(s, wall):
        s.alb = np.ones((S, S, 3), np.float32) * np.array(wall, np.float32); s.emi = np.zeros((S, S, 3), np.float32)
        s.h = np.full((S, S), 0.5, np.float32); s.r = np.full((S, S), 0.78, np.float32); s.m = np.zeros((S, S), np.float32); s.gm = 0.0
    def box(s, x0, y0, x1, y1, alb=None, emi=None, h=None, r=None, m=None):
        sl = (slice(int(y0 * S), int(y1 * S)), slice(int(x0 * S), int(x1 * S)))
        if alb is not None: s.alb[sl] = alb
        if emi is not None: s.emi[sl] = emi
        if h is not None: s.h[sl] = h
        if r is not None: s.r[sl] = r
        if m is not None: s.m[sl] = m
        return sl

def lit_colour(state, v, rng):
    b = 0.22 + 0.48 * ((v % 8) / 7.0) if state != "white" else 0.4 + 0.3 * (v % 4) / 3
    c = {"amber": AMBER, "cool": COOL, "white": WARM, "curtain": AMBER}[state]
    return c * b

def window(cv, x0, y0, x1, y1, state, v, rng, shop=False):
    """glass rect with frame; fills emissive depending on state."""
    fw = 0.035
    cv.box(x0 - fw, y0 - fw, x1 + fw, y1 + fw, alb=(0.20, 0.20, 0.21), h=0.68, r=0.5, m=0.3)      # frame
    sl = cv.box(x0, y0, x1, y1, alb=(0.012, 0.016, 0.024), h=0.0, r=0.06, m=cv.gm)
    hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
    gy = np.linspace(0, 1, hh)[:, None, None]
    cv.alb[sl] = np.array([0.02, 0.03, 0.045]) * (1.2 - 0.7 * gy)                                 # faint sky reflection
    if state == "dark":
        if v >= 6: cv.alb[sl] = (0.30, 0.30, 0.32); cv.r[sl] = 0.55; cv.h[sl] = 0.3             # blinds closed
        elif v >= 4:                                                                          # reflective streak
            xs = np.linspace(0, 1, ww)[None, :, None]; cv.alb[sl] += 0.05 * np.clip(1 - np.abs(xs - 0.3) * 5, 0, 1)
        return
    c = lit_colour(state, v, rng)
    ys = np.linspace(0, 1, hh)[:, None, None]; xs = np.linspace(0, 1, ww)[None, :, None]
    vig = 1 - 0.55 * (np.abs(xs - 0.5) * 2) ** 2 * 0.6 - 0.25 * (np.abs(ys - 0.45) * 2) ** 2   # interior depth: darker toward the edges
    e = c * (0.7 + 0.5 * (1 - ys)) * vig * (0.8 + 0.2 * rng.random())          # brighter near ceiling
    e = np.broadcast_to(e, (hh, ww, 3)).copy()
    e[: max(2, hh // 14), :, :] *= 1.25                                      # ceiling light strip
    if rng.random() < 0.25:                                                  # furniture silhouette
        fx0 = int(ww * rng.uniform(0.05, 0.6)); fw_ = int(ww * rng.uniform(0.15, 0.35)); fh = int(hh * rng.uniform(0.2, 0.45))
        e[hh - fh:, fx0:fx0 + fw_] *= 0.7
    if state == "curtain":
        k = np.floor(xs * rng.integers(5, 9) * 1.0) % 2; e = e * (0.35 + 0.65 * k) * np.ones((hh, ww, 1))
    e = gaussian_filter(e, (2.0, 2.0, 0)); cv.emi[sl] = np.clip(e, 0, 1.2)

def draw_cell(g, k, rng):
    state = [n for n, (a, b) in STATE.items() if a <= k < b][0]; v = k - STATE[state][0]
    if g == 0:   # glass curtain wall
        cv = Cv((0.10, 0.11, 0.14)); cv.gm = 0.6; window(cv, 0.0, 0.02, 1.0, 0.80, state, v, rng)
        cv.box(0.0, 0.80, 1, 1, alb=(0.10, 0.11, 0.13), h=0.6, r=0.35, m=0.7); cv.box(0.48, 0.02, 0.52, 0.8, alb=(0.15, 0.16, 0.18), h=0.7, m=0.6)
    elif g == 1:  # office ribbon
        cv = Cv((0.66, 0.66, 0.64)); window(cv, 0.07, 0.24, 0.93, 0.76, state, v, rng)
    elif g == 2:  # apartment w/ balcony
        cv = Cv((0.74, 0.70, 0.64)); window(cv, 0.16, 0.08, 0.66, 0.62, state, v, rng)
        cv.box(0, 0.66, 1, 0.76, alb=(0.45, 0.45, 0.44), h=0.85)
        for i in range(12): cv.box(0.04 + i * 0.08, 0.76, 0.06 + i * 0.08, 0.98, alb=(0.25, 0.26, 0.28), h=0.75, m=0.4)
        cv.box(0, 0.76, 1, 0.78, alb=(0.3, 0.3, 0.3), h=0.8); cv.box(0, 0.96, 1, 0.98, alb=(0.3, 0.3, 0.3), h=0.8)
    elif g == 3:  # old building, small window
        cv = Cv((0.60, 0.57, 0.52)); window(cv, 0.28, 0.26, 0.68, 0.70, state, v, rng)
        if k % 3 == 0: cv.box(0.74, 0.42, 0.96, 0.62, alb=(0.78, 0.78, 0.76), h=0.85, r=0.5, m=0.2)
        cv.alb += rng.normal(0, 0.02, (S, S, 1)).astype(np.float32)
    elif g == 4:  # brick / tile
        cv = Cv((0.50, 0.28, 0.22)); window(cv, 0.22, 0.18, 0.78, 0.70, state, v, rng)
        cv.box(0.18, 0.72, 0.82, 0.76, alb=(0.75, 0.72, 0.68), h=0.8)
        for yy in range(0, S, 16): cv.alb[yy:yy + 2] *= 0.82; cv.h[yy:yy + 2] = 0.42
    elif g == 5:  # dark paired windows
        cv = Cv((0.20, 0.22, 0.25)); cv.gm = 0.5; window(cv, 0.08, 0.14, 0.46, 0.80, state, v, rng); window(cv, 0.54, 0.14, 0.92, 0.80, state, (v + 3) % 8 if state != "dark" else v, rng)
    elif g == 6:  # hotel / fins
        cv = Cv((0.76, 0.76, 0.72)); window(cv, 0.14, 0.10, 0.86, 0.86, state, v, rng)
        cv.box(0.0, 0, 0.07, 1, alb=(0.62, 0.62, 0.6), h=0.85); cv.box(0.93, 0, 1, 1, alb=(0.62, 0.62, 0.6), h=0.85)
    elif g == 7:  # narrow commercial, metallic
        cv = Cv((0.38, 0.40, 0.46)); cv.gm = 0.5; window(cv, 0.10, 0.20, 0.90, 0.72, state, v, rng); cv.m[:] = np.maximum(cv.m, 0.15)
    elif g == 8:  # shopfront glass
        cv = Cv((0.30, 0.30, 0.32)); window(cv, 0.05, 0.22, 0.95, 0.90, state, v, rng, True)
        col = [(0.5, 0.1, 0.12), (0.12, 0.25, 0.4), (0.1, 0.35, 0.2), (0.45, 0.35, 0.1)][k % 4]
        cv.box(0, 0.0, 1, 0.17, alb=col, h=0.7, r=0.6)
        if state != "dark": cv.emi[: int(0.17 * S)] = np.array(col) * 0.5 * (0.6 + 0.4 * (v % 3) / 2)
    elif g == 9:  # shop with fascia band
        cv = Cv((0.22, 0.22, 0.24)); window(cv, 0.06, 0.34, 0.94, 0.92, state, v, rng, True)
        cv.box(0, 0.05, 1, 0.28, alb=(0.08, 0.08, 0.09), h=0.8)
        if state != "dark": cv.emi[int(.1 * S):int(.23 * S), int(.08 * S):int(.92 * S)] = np.array([(1, .3, .5), (.3, .9, 1), (1, .75, .2), (.4, 1, .5)][k % 4]) * 0.7
    elif g == 10:  # izakaya, small warm windows + noren
        cv = Cv((0.18, 0.15, 0.13)); window(cv, 0.08, 0.38, 0.40, 0.80, state, v, rng); window(cv, 0.60, 0.38, 0.92, 0.80, state, v, rng)
        cv.box(0.05, 0.12, 0.95, 0.30, alb=(0.45, 0.05, 0.06), h=0.7, r=0.9)
        if state != "dark": cv.emi[int(.12 * S):int(.30 * S), int(.05 * S):int(.95 * S)] = np.array([0.9, 0.12, 0.1]) * 0.45
    else:          # 11: shutter / dark concrete
        cv = Cv((0.30, 0.30, 0.30))
        for yy in range(int(0.2 * S), int(0.95 * S), 8): cv.box(0.08, yy / S, 0.92, (yy + 4) / S, alb=(0.45, 0.46, 0.48), h=0.62, m=0.6, r=0.4)
        if state in ("amber", "white"): cv.emi[int(.02 * S):int(.12 * S), int(.3 * S):int(.7 * S)] = AMBER * 0.7
    cv.alb *= (1 + 0.07 * gaussian_filter(rng.standard_normal((S, S)), 2.5)[..., None] * 4 + 0.04 * (rng.random(S)[None, :, None] - 0.5)).astype(np.float32)   # grime + streaks
    # downsample S->CELL
    d = lambda a: a.reshape(CELL, S // CELL, CELL, S // CELL, *a.shape[2:]).mean((1, 3))
    return d(cv.alb), d(cv.emi), d(cv.h), d(cv.r), d(cv.m)

def build_facade_atlas():
    W, H = COLS * CELL, ROWS * CELL
    A = np.zeros((H, W, 3), np.float32); E = np.zeros_like(A); Hh = np.zeros((H, W), np.float32); R = np.zeros_like(Hh); M = np.zeros_like(Hh)
    for g in range(GROUPS):
        for k in range(32):
            rng = np.random.default_rng(1000 * g + k); idx = g * 32 + k; cx, cy = idx % COLS, idx // COLS
            a, e, h, r, m = draw_cell(g, k, rng)
            sl = (slice(cy * CELL, (cy + 1) * CELL), slice(cx * CELL, (cx + 1) * CELL))
            A[sl], E[sl], Hh[sl], R[sl], M[sl] = a, e, h, r, m
    return A, E, Hh, R, M

def normal_from_height(h, strength=3.0):
    dy, dx = np.gradient(h)
    n = np.stack([-dx * strength, dy * strength, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5
def save(a, name, mode="RGB"):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8), mode).save(TEX / name)

def build_outer_atlas(A, E):
    """16x16 macro cells (4 bays x 4 floors each, 32 px per window). Group = wall style 0-7, 32 variants of rising lit fraction."""
    W = 16 * CELL; OA = np.zeros((W, W, 3), np.float32); OE = np.zeros_like(OA); w = CELL // 4
    def cellimg(idx, arr):
        cx, cy = idx % COLS, idx // COLS; c = arr[cy * CELL:(cy + 1) * CELL, cx * CELL:(cx + 1) * CELL]
        return c.reshape(w, CELL // w, w, CELL // w, 3).mean((1, 3))     # 32x32
    for g in range(8):
        for v in range(32):
            rng = np.random.default_rng(7000 + g * 40 + v); f = 0.04 + 0.9 * v / 31
            idx = g * 32 + v; ox, oy = (idx % 16) * CELL, (idx // 16) * CELL
            for fl in range(4):
                floor_lit = rng.random() < min(1, f * 1.25)
                for b in range(4):
                    on = rng.random() < (0.9 if floor_lit else 0.05)
                    st = "dark" if not on else rng.choice(["amber", "amber", "amber", "cool", "white", "curtain"])
                    a0, b0 = STATE[st]; k = int(rng.integers(a0, b0 if st != "dark" else 6))
                    ci = g * 32 + k
                    sl = (slice(oy + fl * w, oy + (fl + 1) * w), slice(ox + b * w, ox + (b + 1) * w))
                    OA[sl] = cellimg(ci, A); OE[sl] = cellimg(ci, E)
    return OA, OE

def tile_noise(n, sig, rng): 
    x = gaussian_filter(rng.standard_normal((n, n)), sig, mode="wrap"); return (x - x.mean()) / (x.std() + 1e-6)

def build_ground_tiles():
    rng = np.random.default_rng(5); n = 1024
    # asphalt: dark, grainy, wet puddles (low roughness)
    g = tile_noise(n, 1.2, rng); low = tile_noise(n, 70, rng); mid = tile_noise(n, 22, rng)
    puddle = np.clip((low - 0.25) * 1.6, 0, 1); alb = np.clip(0.075 + 0.012 * g + 0.004 * mid - 0.02 * puddle, 0.02, 0.2)
    rough = np.clip(0.50 - 0.45 * puddle + 0.02 * g, 0.05, 0.8)
    A = np.repeat(alb[..., None], 3, -1); A[..., 2] *= 1.05
    save(A, "asphalt_base.png"); save(np.stack([np.ones((n, n)), rough, np.zeros((n, n))], -1), "asphalt_orm.png")
    # pavement: 1 m pavers, joints, light grey, wet
    px = (np.arange(n) % 128) / 128.0; joint = ((px < 0.03)[None, :] | (px < 0.03)[:, None]).astype(np.float32)
    tone = np.repeat(np.repeat(rng.normal(0, 0.03, (8, 8)), 128, 0), 128, 1)
    alb = np.clip(0.32 + tone + 0.025 * g - 0.14 * joint, 0.05, 0.6); rough = np.clip(0.55 + 0.1 * g - 0.4 * np.clip(puddle * 1.4, 0, 1) + 0.25 * joint, 0.1, 0.95)
    A = np.repeat(alb[..., None], 3, -1); A[..., 0] *= 1.02
    save(A, "pavement_base.png"); save(np.stack([np.ones((n, n)), rough, np.zeros((n, n))], -1), "pavement_orm.png")
    # concrete ground (blocks between roads)
    alb = np.clip(0.20 + 0.02 * g + 0.006 * mid, 0.03, 0.5); rough = np.clip(0.7 + 0.06 * g - 0.3 * np.clip(puddle, 0, 1), 0.2, 0.95)
    A = np.repeat(alb[..., None], 3, -1)
    save(A, "ground_base.png"); save(np.stack([np.ones((n, n)), rough, np.zeros((n, n))], -1), "ground_orm.png")

PAL = [(255, 40, 120), (30, 220, 255), (255, 190, 40), (255, 60, 40), (240, 240, 255), (70, 255, 120), (150, 80, 255)]
def glyphs(dr, x, y, w, h, col, rng, vertical=False):
    n = int(rng.integers(2, 5)) if not vertical else int(rng.integers(3, 6))
    cw, ch = (w / n, h) if not vertical else (w, h / n)
    for i in range(n):
        gx, gy = (x + i * cw, y) if not vertical else (x, y + i * ch)
        pts = lambda: (gx + cw * (0.15 + 0.7 * rng.integers(0, 3) / 2), gy + ch * (0.15 + 0.7 * rng.integers(0, 3) / 2))
        lw = max(2, int(min(cw, ch) * 0.055))
        for _ in range(int(rng.integers(2, 5))):
            a, b = pts(), pts()
            if a != b: dr.line([a, b], fill=col, width=lw)
        if rng.random() < 0.3: dr.ellipse([gx + cw * .25, gy + ch * .25, gx + cw * .75, gy + ch * .75], outline=col, width=lw)
def build_sign_atlas():
    from PIL import ImageDraw
    W = 2048; base = Image.new("RGB", (W, W), (8, 8, 10)); emi = Image.new("RGB", (W, W), (0, 0, 0)); rng = np.random.default_rng(77)
    def cell(x, y, w, h, vertical):
        c = PAL[int(rng.integers(0, len(PAL)))]; style = int(rng.integers(0, 3)); bgc = (12, 12, 16)
        if style == 2: bgc = tuple(int(v * 0.8) for v in c)
        fg = c if style != 2 else (255, 255, 255)
        for im, bright in ((base, 0.55), (emi, 1.0)):
            dr = ImageDraw.Draw(im); b = tuple(int(v * bright) for v in bgc) if im is base else (tuple(int(v * 0.6) for v in bgc) if style == 2 else (0, 0, 0))
            dr.rectangle([x, y, x + w - 1, y + h - 1], fill=b)
            col = tuple(int(v * bright) for v in fg)
            dr.rectangle([x + 3, y + 3, x + w - 4, y + h - 4], outline=tuple(int(v * bright) for v in c), width=2)
            glyphs(dr, x + 14, y + 14, w - 28, h - 28, col, np.random.default_rng(int(rng.integers(0, 1 << 30))), vertical)
    for j in range(8):
        for i in range(8): cell(i * 256, j * 128, 256, 128, False)
    for j in range(2):
        for i in range(16): cell(i * 128, 1024 + j * 512, 128, 512, True)
    ea = np.asarray(emi, np.float32) / 255.0; ea = ea + 0.8 * gaussian_filter(ea, (3, 3, 0)); emi = Image.fromarray((np.clip(ea, 0, 1) * 255).astype(np.uint8))
    base.save(TEX / "sign_base.png"); emi.save(TEX / "sign_emissive.png")
    # screen placeholder: dim blue gradient with colour bars
    w, h = 512, 288; yy, xx = np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None]
    img = np.zeros((h, w, 3), np.float32); img[..., 2] = 0.30 + 0.15 * (1 - yy); img[..., 1] = 0.12; img[..., 0] = 0.10
    for i, c in enumerate(PAL): img[int(h * .78):int(h * .92), int(w * (.05 + i * .13)):int(w * (.05 + i * .13 + .11))] = np.array(c) / 255 * 0.8
    save(img, "screen_emissive.png"); save(img * 0.25, "screen_base.png")

if __name__ == "__main__":
    A, E, Hh, R, M = build_facade_atlas()
    save(A, "facade_base.png"); save(E, "facade_emissive.png"); save(normal_from_height(Hh)[::2, ::2], "facade_normal.png")
    ao = 0.75 + 0.25 * np.clip(Hh * 1.4, 0, 1)
    save(np.stack([ao, R, M], -1)[::2, ::2], "facade_orm.png")
    OA, OE = build_outer_atlas(A, E); save(OA, "outer_base.png"); save(OE, "outer_emissive.png")
    build_ground_tiles(); build_sign_atlas(); print("textures ok", A.shape)
