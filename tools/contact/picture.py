"""The rabbit of the contact page, made from the Blender render (GrandSaut, 3200 x 2400 on a
transparent background).

Usage: python picture.py <GrandSaut-Alpha.png> <public/images> [eye_blur] [halo_blur] [halo]

Writes grandsaut-3200.webp and grandsaut-1600.webp (src/components/rabbit/ContactPicture.tsx).
The render is kept as it is except for the eye, whose red gets a Gaussian blur. The red of the
eye is cut out of the render and laid back over it twice:

  halo   blurred wide (halo_blur, default 40 px) at part strength (halo, default 0.6), so the
         red spreads into the skin round the eye
  eye    blurred a little (eye_blur, default 14 px) at full strength, which softens the eye
         itself and its outline

Radii are the standard deviation in px of the 3200 px render. Both layers stay inside the
rabbit's outline, and nothing outside BOX is touched. Passing 0 0 0 writes the render untouched.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

SIZE = (3200, 2400)
BOX = (380, 900, 1100, 1440)  # left, top, right, bottom: the part of the render that may change
EYE = (735, 1170)  # centre of the eye
REACH = (230, 150)  # half axes of the ellipse round the eye in which red counts as the eye
QUALITY = 82


def blur(a, sigma):
    """Gaussian blur of a float image (zero outside it)."""
    if sigma <= 0:
        return a
    reach = int(np.ceil(sigma * 3))
    kernel = np.exp(-0.5 * (np.arange(-reach, reach + 1) / sigma) ** 2)
    kernel /= kernel.sum()
    for axis in (1, 0):
        a = np.apply_along_axis(np.convolve, axis, a, kernel, 'same')
    return a.astype(np.float32)


def soften_eye(src, eye_blur, halo_blur, halo):
    reg = np.asarray(src.crop(BOX)).astype(np.float32) / 255
    rgb, alpha = reg[..., :3], reg[..., 3]
    h, w = alpha.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = EYE[0] - BOX[0], EYE[1] - BOX[1]

    # how much of a pixel is the red of the eye; the ellipse keeps the pink nose out of it
    red = np.clip((rgb[..., 0] - rgb[..., 1] - 0.22) / 0.35, 0, 1) * alpha
    d = np.sqrt(((xx - cx) / REACH[0]) ** 2 + ((yy - cy) / REACH[1]) ** 2)
    cut = red * np.clip(1.6 - d * 1.6, 0, 1)

    out = rgb * alpha[..., None]  # premultiplied
    for sigma, strength in ((halo_blur, halo), (eye_blur, 1.0)):
        if sigma <= 0 or strength <= 0:
            continue
        colour = np.dstack([blur(rgb[..., i] * cut, sigma) for i in range(3)])
        cover = blur(cut, sigma)
        edge = max(cover[0].max(), cover[-1].max(), cover[:, 0].max(), cover[:, -1].max()) * strength
        assert edge < 1 / 255, f'a blur of {sigma} px reaches the edge of BOX ({edge:.4f})'
        # laid over the render and kept inside the rabbit's outline (source-atop)
        out = colour * strength * alpha[..., None] + out * (1 - cover[..., None] * strength)

    straight = np.where(alpha[..., None] > 0, out / np.maximum(alpha[..., None], 1e-6), rgb)
    patch = np.dstack([straight, alpha])
    patch = Image.fromarray(np.clip(patch * 255 + 0.5, 0, 255).astype(np.uint8), 'RGBA')
    done = src.copy()
    done.paste(patch, BOX[:2])
    return done


def main(src_path, out_dir, eye_blur=14.0, halo_blur=40.0, halo=0.6):
    src = Image.open(src_path).convert('RGBA')
    assert src.size == SIZE, src.size
    picture = soften_eye(src, eye_blur, halo_blur, halo)
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    for width in (3200, 1600):
        im = picture if width == SIZE[0] else picture.resize((width, width * 3 // 4), Image.LANCZOS)
        path = out_dir / f'grandsaut-{width}.webp'
        im.save(path, 'WEBP', quality=QUALITY, method=6)
        print(f'{path}: {im.width} x {im.height}, {path.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], *(float(v) for v in sys.argv[3:6]))
