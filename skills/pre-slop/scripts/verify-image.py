"""Read-only check for smaller lossless still-image replacements. Requires Pillow."""
import json
import os
import sys
import warnings
from PIL import Image

def inspect_image(image):
    if image.format not in {"PNG", "WEBP", "JPEG"} or getattr(image, "n_frames", 1) != 1:
        raise ValueError("Unsupported format or animation")
    if image.mode not in {"RGB", "RGBA", "L", "LA", "P", "1"}:
        raise ValueError("Unsupported source precision or color model")
    if image.format == "PNG":
        with open(image.filename, "rb") as stream:
            header = stream.read(25)
            if len(header) < 25 or header[24] > 8:
                raise ValueError("High precision PNG requires a separate check")
    image.load()
    return (image.size, image.getexif().get(274, 1),
            *(image.info.get(k) for k in ("icc_profile", "gamma", "chromaticity", "srgb")))

def verify(src, dst):
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(src) as a, Image.open(dst) as b:
            if b.format not in {"PNG", "WEBP"}:
                raise ValueError("Use a lossless PNG or WebP candidate")
            if b.format == "WEBP":
                # The lossless still-image bitstream uses VP8L, including inside VP8X.
                with open(dst, "rb") as stream:
                    stream.seek(12)
                    while True:
                        chunk = stream.read(8)
                        if len(chunk) != 8 or chunk[:4] in (b"VP8 ", b"ANMF"):
                            raise ValueError("Lossless WebP bitstream not confirmed")
                        if chunk[:4] == b"VP8L":
                            break
                        n = int.from_bytes(chunk[4:], "little")
                        stream.seek(n + n % 2, 1)
            if inspect_image(a) != inspect_image(b):
                raise ValueError("Dimensions, orientation or color metadata differ")
            for y in range(0,a.height,128):
                box = (0,y,a.width,min(a.height,y+128))
                if a.crop(box).convert("RGBA").tobytes() != b.crop(box).convert("RGBA").tobytes():
                    raise ValueError("Decoded pixels differ, including alpha or hidden RGB")
            saved = os.path.getsize(src) - os.path.getsize(dst)
            if saved <= 0:
                raise ValueError("Candidate does not save bytes")
            return {"equivalent":True,"bytes_saved":saved,"width":a.width,"height":a.height}

if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 verify-image.py ORIGINAL CANDIDATE")
    try:
        print(json.dumps(verify(*sys.argv[1:])))
    except Exception as exc:
        print(json.dumps({"accepted":False,"keep_original":True,"reason":str(exc)}))
        sys.exit(1)
