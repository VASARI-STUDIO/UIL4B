"""Encodes the two export-card covers from scripts/render-uil4b-guide-covers.mjs's PNGs.

  python scripts/shrink-uil4b-guide-covers.py <style guide png> <icon set png> <public folder>

Writes public/home-exports/uil4b-style-guide-{425,850}.{webp,avif} and uil4b-icon-set-{360,706}.{webp,avif}. Each file takes the highest
quality that stays inside LIMITS (the byte size of the file it replaces); one that cannot is printed as OVER.
"""
import os
import sys

from PIL import Image

style_png, icon_png, public = sys.argv[1], sys.argv[2], sys.argv[3]
LIMITS = {
    ('style-guide', 425, 'avif'): 10349, ('style-guide', 425, 'webp'): 14458,
    ('style-guide', 850, 'avif'): 28651, ('style-guide', 850, 'webp'): 41292,
    ('icon-set', 360, 'avif'): 10328, ('icon-set', 360, 'webp'): 14312,
    ('icon-set', 706, 'avif'): 22318, ('icon-set', 706, 'webp'): 39638,
}
JOBS = {'style-guide': (style_png, (425, 850)), 'icon-set': (icon_png, (360, 706))}

for name, (src, widths) in JOBS.items():
    img = Image.open(src).convert('RGB')
    for w in widths:
        small = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
        for ext, fmt in (('webp', 'WEBP'), ('avif', 'AVIF')):
            path = os.path.join(public, 'home-exports', f'uil4b-{name}-{w}.{ext}')
            cap = LIMITS[(name, w, ext)]
            q = 84
            while True:
                opts = {'quality': q, 'method': 6} if fmt == 'WEBP' else {'quality': q, 'speed': 2}
                small.save(path, fmt, **opts)
                if os.path.getsize(path) <= cap or q <= 30:
                    break
                q -= 3
            print(f'{name}-{w}.{ext}', small.size, os.path.getsize(path), 'cap', cap, 'q', q, 'OVER' if os.path.getsize(path) > cap else '')
