#!/usr/bin/env python3
"""Make the web sizes the Photography gallery needs from original photos.

Usage: python3 scripts/photo_sizes.py assets/photos/macro/17-new-photo.jpg [more photos ...]

For each original this writes a grid thumbnail under assets/photos/thumbs/
and a lightbox image under assets/photos/large/, each as WebP and JPEG,
converted to sRGB with all metadata removed. It then prints the <button>
line to paste into photography.html. The original is left untouched.
Run it from the repository root. It needs Pillow (pip install Pillow).
"""

import io
import re
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

PHOTOS = Path("assets/photos")
THUMBS = PHOTOS / "thumbs"
LARGE = PHOTOS / "large"
SITE_ROOT = ""  # relative to photography.html, so the same markup works at /README/ and at the domain root

# Twice the widest column a photo is shown in: City uses three wider columns.
THUMB_WIDTH = 480
THUMB_WIDTH_BY_FOLDER = {"city": 660}
LARGE_LONG_EDGE = 2000
THUMB_QUALITY = 80
LARGE_QUALITY = 82

SRGB = ImageCms.createProfile("sRGB")


def load(path):
    """Open the photo upright and return it with its colour profile, if any."""
    image = Image.open(path)
    profile = image.info.get("icc_profile")
    return ImageOps.exif_transpose(image).convert("RGB"), profile


def resized(image, profile, size):
    out = image.resize(size, Image.LANCZOS, reducing_gap=3.0)
    if profile:
        out = ImageCms.profileToProfile(
            out,
            ImageCms.ImageCmsProfile(io.BytesIO(profile)),
            SRGB,
            renderingIntent=ImageCms.Intent.RELATIVE_COLORIMETRIC,
            outputMode="RGB",
        )
    # Pillow writes whatever metadata the image carries, so copy the pixels
    # onto a new image that has none.
    clean = Image.new("RGB", out.size)
    clean.paste(out)
    return clean


def save(image, base, quality):
    base.parent.mkdir(parents=True, exist_ok=True)
    image.save(base.with_suffix(".jpg"), "JPEG", quality=quality, optimize=True, progressive=True)
    image.save(base.with_suffix(".webp"), "WEBP", quality=quality, method=6)


def url(path):
    return SITE_ROOT + path.as_posix()


def process(path):
    relative = path.resolve().relative_to(PHOTOS.resolve())
    if relative.parts[0] in (THUMBS.name, LARGE.name):
        raise ValueError("this is a generated file, not an original")
    folder = relative.parts[0] if len(relative.parts) > 1 else ""
    group = folder or "nature"
    stem = relative.with_suffix("")

    image, profile = load(path)
    width, height = image.size

    thumb_width = min(width, THUMB_WIDTH_BY_FOLDER.get(folder, THUMB_WIDTH))
    thumb_size = (thumb_width, round(height * thumb_width / width))
    save(resized(image, profile, thumb_size), THUMBS / stem, THUMB_QUALITY)

    scale = min(1, LARGE_LONG_EDGE / max(width, height))
    large_size = (round(width * scale), round(height * scale))
    save(resized(image, profile, large_size), LARGE / stem, LARGE_QUALITY)

    alt = re.sub(r"^\d+-", "", path.stem).replace("-", " ").capitalize()
    # Macro is the category shown when the page opens; the others start hidden.
    hidden = "" if group == "macro" else " hidden"
    return (
        f'<button type="button" class="photo-card" data-group="{group}"{hidden} '
        f'data-full="{url(LARGE / stem)}.jpg" '
        f'data-full-width="{large_size[0]}" data-full-height="{large_size[1]}">'
        f'<picture><source type="image/webp" srcset="{url(THUMBS / stem)}.webp">'
        f'<img src="{url(THUMBS / stem)}.jpg" width="{thumb_size[0]}" height="{thumb_size[1]}" '
        f'alt="{alt}" loading="lazy" decoding="async"></picture></button>'
    )


def main(paths):
    if not paths:
        print(__doc__.strip(), file=sys.stderr)
        return 2
    failed = 0
    for name in paths:
        try:
            print(process(Path(name)))
        except (OSError, ValueError) as error:
            failed += 1
            print(f"{name}: {error}", file=sys.stderr)
    if failed < len(paths):
        print(
            "\nPaste each line into photography.html beside the other photos of its "
            "category, then edit its alt text.",
            file=sys.stderr,
        )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
