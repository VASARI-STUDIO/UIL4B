"""Joins each homepage kit's small page pictures into one, so the page strip is one request and not 25.

  python scripts/kit-strip.py

public/home-exports/v2/<kit>/pNN-s.webp (120x68) -> strip.webp. Each page sits in a 124 wide cell with its own edge
colour repeated 2 either side, so a page scaled down never shows a line of its neighbour. src/components/home/homeKits.js
(kitStripThumb) holds the same two numbers.
"""
import glob
import os

from PIL import Image

EDGE = 2
for kit in sorted(glob.glob('public/home-exports/v2/*/')):
    pages = [Image.open(f).convert('RGB') for f in sorted(glob.glob(os.path.join(kit, 'p*-s.webp')))]
    w, h = pages[0].size
    cell = w + 2 * EDGE
    strip = Image.new('RGB', (cell * len(pages), h))
    for i, page in enumerate(pages):
        x = i * cell
        strip.paste(page.crop((0, 0, 1, h)).resize((EDGE, h)), (x, 0))
        strip.paste(page, (x + EDGE, 0))
        strip.paste(page.crop((w - 1, 0, w, h)).resize((EDGE, h)), (x + EDGE + w, 0))
    out = os.path.join(kit, 'strip.webp')
    strip.save(out, 'WEBP', quality=88, method=6)
    print(out, len(pages), os.path.getsize(out))
