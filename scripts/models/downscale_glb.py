"""Write a copy of a .glb with every embedded texture capped at a maximum size.

    python scripts/models/downscale_glb.py in.glb out.glb 2048

Pure Python (Pillow): parses the GLB container, re-encodes each image that is larger than
the cap in its own format (PNG, JPEG q88, WebP q85), then repacks the GLB binary chunk
with 4-byte alignment. Meshopt-compressed views (EXT_meshopt_compression) keep their
fallback buffer; their real data region inside the binary chunk is moved with the rest.
Used for the medium-tier samurai (docs/05: 2048 textures on Medium).
"""
import io
import json
import struct
import sys

from PIL import Image


def read_glb(path):
    data = open(path, "rb").read()
    magic, version, _ = struct.unpack_from("<III", data, 0)
    assert magic == 0x46546C67 and version == 2, "not a glTF 2.0 binary"
    off, js, binc = 12, None, b""
    while off < len(data):
        ln, typ = struct.unpack_from("<II", data, off)
        chunk = data[off + 8 : off + 8 + ln]
        if typ == 0x4E4F534A:
            js = json.loads(chunk)
        elif typ == 0x004E4942:
            binc = chunk
        off += 8 + ln
    return js, binc


def pad4(b, fill=b"\0"):
    return b + fill * ((4 - len(b) % 4) % 4)


def main(src, dst, cap):
    js, binc = read_glb(src)
    views = js["bufferViews"]
    replace = {}
    for img in js.get("images", []):
        if "bufferView" not in img:
            continue
        bv = views[img["bufferView"]]
        start = bv.get("byteOffset", 0)
        raw = binc[start : start + bv["byteLength"]]
        im = Image.open(io.BytesIO(raw))
        if max(im.size) <= cap:
            continue
        k = cap / max(im.size)
        size = (max(1, round(im.width * k)), max(1, round(im.height * k)))
        small = im.resize(size, Image.LANCZOS)
        out = io.BytesIO()
        mime = img.get("mimeType")
        if mime == "image/jpeg":
            small.convert("RGB").save(out, "JPEG", quality=88, optimize=True)
        elif mime == "image/webp":
            small.save(out, "WEBP", quality=85, method=6)
        else:
            small.save(out, "PNG", optimize=True)
        replace[img["bufferView"]] = out.getvalue()
        print(f"  {img.get('name', '?')}: {im.size} -> {size}")

    # Every region that lives in the GLB binary chunk (buffer 0): plain views, or the
    # compressed data of meshopt views (whose outer view points at a fallback buffer).
    new_bin = b""
    for i, bv in enumerate(views):
        mo = bv.get("extensions", {}).get("EXT_meshopt_compression")
        region = mo if mo is not None and mo.get("buffer", 0) == 0 else bv
        if region.get("buffer", 0) != 0:
            continue
        start = region.get("byteOffset", 0)
        payload = replace.get(i, binc[start : start + region["byteLength"]])
        new_bin = pad4(new_bin)
        region["byteOffset"] = len(new_bin)
        region["byteLength"] = len(payload)
        new_bin += payload
    new_bin = pad4(new_bin)
    js["buffers"][0]["byteLength"] = len(new_bin)

    jbytes = pad4(json.dumps(js, separators=(",", ":")).encode(), b" ")
    total = 12 + 8 + len(jbytes) + 8 + len(new_bin)
    with open(dst, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(jbytes), 0x4E4F534A) + jbytes)
        f.write(struct.pack("<II", len(new_bin), 0x004E4942) + new_bin)
    print(f"{src} -> {dst}: {total / 1e6:.2f} MB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
