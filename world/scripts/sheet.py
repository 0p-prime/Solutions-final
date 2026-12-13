"""Contact sheet of the final renders: sheet.py <dir>"""
import sys, os
from PIL import Image, ImageDraw
d = sys.argv[1]; names = ["hero_v2", "aerial_v2", "street_v2"]
ims = [Image.open(os.path.join(d, n + ".png")).convert("RGB") for n in names]
W = 1920; hero = ims[0].resize((W, 1080)); small = [im.resize((W // 2, 540)) for im in ims[1:]]
sheet = Image.new("RGB", (W, 1080 + 540 + 40), (8, 8, 10)); sheet.paste(hero, (0, 0)); sheet.paste(small[0], (0, 1080 + 40)); sheet.paste(small[1], (W // 2, 1080 + 40))
dr = ImageDraw.Draw(sheet); dr.text((12, 1086), "hero (NNW of the crossing, looking SSE)   |   aerial approach   |   street level at the crossing edge        Map data (c) OpenStreetMap contributors (ODbL). Elevation: NASA SRTM.", fill=(200, 200, 200))
sheet.save(os.path.join(d, "sheet_v2.png"))
