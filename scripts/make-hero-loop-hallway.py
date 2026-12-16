"""Cuts the hero loop's alt-text photo from the app's From image sample.

  python scripts/make-hero-loop-hallway.py <public folder>

public/samples/from-image/interior.webp (1536x1024) -> public/hero-loop/hallway-{400,800}.{webp,avif}, the widths loopData.js IMAGES
lists. Same encoder rule as shrink-home-kit-pages.py: the highest quality that stays inside LIMIT bytes, not below FLOOR.
"""
import os
import sys

from PIL import Image

public = sys.argv[1]
LIMIT = {400: 18_000, 800: 50_000}  # the riders files these replace were 17.8 KB and 49.7 KB (WebP)
FLOOR, CEIL = 40, 84

img = Image.open(os.path.join(public, 'samples', 'from-image', 'interior.webp')).convert('RGB')
for w in (400, 800):
    small = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
    for ext, fmt in (('webp', 'WEBP'), ('avif', 'AVIF')):
        path = os.path.join(public, 'hero-loop', f'hallway-{w}.{ext}')
        for q in range(CEIL, FLOOR - 1, -3):
            opts = {'quality': q, 'method': 6} if fmt == 'WEBP' else {'quality': q, 'speed': 2}
            small.save(path, fmt, **opts)
            if os.path.getsize(path) <= LIMIT[w]:
                break
        print(path, os.path.getsize(path), 'bytes, quality', q)
