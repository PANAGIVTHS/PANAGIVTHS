"""Encode captured frames as a looping GIF.

    python3 encode_clean.py FRAMES_DIR OUT.gif [--colors N] [--fps F] [--every K]

The loop starts and ends on an empty frame, so frames are not blended. To keep the file small:
one shared palette of N colours, and every pixel that didn't change since the previous frame
becomes transparent, which gives LZW long runs to compress (the rain changes only a few cells a frame).
--every K keeps every K-th captured frame (capture at 15 fps, --every 2 --fps 7.5 for half the frames)."""
import argparse, glob, os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("src"); ap.add_argument("out")
ap.add_argument("--colors", type=int, default=32)
ap.add_argument("--fps", type=float, default=15)
ap.add_argument("--every", type=int, default=1)
a = ap.parse_args()

files = sorted(glob.glob(f"{a.src}/f*.png"))[::a.every]
if not files:
    raise SystemExit(f"no frames in {a.src}")
frames = [Image.open(f).convert("RGB") for f in files]

# palette from a spread of frames so koi, crumbs and ripples all get colours; one index stays free for transparency
sample = Image.new("RGB", (frames[0].width, frames[0].height * 8))
for k in range(8):
    sample.paste(frames[(len(frames) - 1) * k // 7], (0, frames[0].height * k))
n = min(a.colors, 255)
pal = sample.quantize(colors=n, method=Image.Quantize.MEDIANCUT)
TRANSP = n  # index n is unused by the palette
palette = pal.getpalette()[:3 * n] + [0, 0, 0] * (256 - n)

out, prev = [], None
for frame in frames:
    cur = np.asarray(frame.quantize(palette=pal, dither=Image.Dither.NONE))
    # exact: a pixel is transparent only if its colour is identical to the previous frame's
    # (a lossy threshold left faded glyphs behind, and the water slowly turned grey)
    arr = cur.copy() if prev is None else np.where(cur == prev, TRANSP, cur).astype(np.uint8)
    prev = cur
    im = Image.fromarray(arr.astype(np.uint8), "P")
    im.putpalette(palette)
    out.append(im)

ms = 1000 / a.fps
# GIF delays are in 10 ms steps: alternate so the average matches the frame rate
dur = [int(round((k + 1) * ms / 10) - round(k * ms / 10)) * 10 for k in range(len(out))]
out[0].save(a.out, save_all=True, append_images=out[1:], duration=dur, loop=0, optimize=False,
            transparency=TRANSP, disposal=1)
print(os.path.basename(a.out), len(out), "frames", f"{sum(dur) / 1000:.1f} s", f"{os.path.getsize(a.out) / 1e6:.2f} MB")
