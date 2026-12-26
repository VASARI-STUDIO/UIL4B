"""Turns scripts/render-home-showcase.mjs's PNGs into the WebP files the homepage's kits section loads.

  python scripts/shrink-home-showcase.py <png folder> <public folder>

<png>/<slot>/<page>.png -> <public>/home-showcase/<slot>/<page>-t.webp (600px tall) and -l.webp (1080px tall).
"""
import os
import sys

from PIL import Image

png, public = sys.argv[1], sys.argv[2]
total = {'t': 0, 'l': 0}
for slot in sorted(os.listdir(png)):
    out = os.path.join(public, 'home-showcase', slot)
    os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(os.path.join(png, slot))):
        img = Image.open(os.path.join(png, slot, f)).convert('RGB')
        ratio = 1280 / 720 if img.width > img.height else 794 / 1123
        for tag, h in (('t', 600), ('l', 1080)):
            path = os.path.join(out, f'{f[:-4]}-{tag}.webp')
            img.resize((round(h * ratio), h), Image.LANCZOS).save(path, 'WEBP', quality=82, method=6)
            total[tag] += os.path.getsize(path)
print({k: f'{v / 1024:.0f} KB' for k, v in total.items()})
