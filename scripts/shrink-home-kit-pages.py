"""Turns scripts/render-home-kit-pages.mjs's PNGs into the WebP (and AVIF) files the homepage loads.

  python scripts/shrink-home-kit-pages.py <png folder> <public folder>

Kit pages: <png>/<kit>/pNN.png (1920x1080) -> public/home-exports/v2/<kit>/pNN-{s,m,l}.webp at 120x68, 480x270 and 1920x1080.
Run scripts/kit-strip.py after it: the homepage's page strip is one picture made from the -s files.
Hero loop: <png>/guide/gN.png -> public/hero-loop/book-{cover,colours,type}-{560,1120}.{webp,avif}; <png>/kit/ui-kit.png -> ui-kit-{870,1740}.{webp,avif}.
Each file takes the highest quality that stays inside LIMIT bytes (the file it replaces, when `--limits <json>` names one) and not
below FLOOR (55 for a 1920 page, so it stays sharp); one that cannot is printed as OVER.
"""
import json
import os
import sys

from PIL import Image

png, public = sys.argv[1], sys.argv[2]
limits = {}
if '--limits' in sys.argv:
    limits = json.load(open(sys.argv[sys.argv.index('--limits') + 1]))
FLOOR, CEIL = 40, 84
over = []


def save(img, path, fmt, floor=40):
    """Highest quality within the old file's size (limits[path]); the lowest tried if none fits."""
    cap = limits.get(os.path.relpath(path, public).replace('\\', '/'))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    best = None
    for q in range(CEIL, floor - 1, -3):
        opts = {'quality': q, 'method': 6} if fmt == 'WEBP' else {'quality': q, 'speed': 2}
        img.save(path, fmt, **opts)
        best = q
        if cap is None or os.path.getsize(path) <= cap:
            return
    over.append((path, os.path.getsize(path), cap, best))


def resized(img, w):
    return img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)


kits = [d for d in sorted(os.listdir(png)) if d.startswith('uil4b-')]
for kit in kits:
    for f in sorted(os.listdir(os.path.join(png, kit))):
        img = Image.open(os.path.join(png, kit, f)).convert('RGB')
        stem = f[:-4]
        for tag, (w, h) in {'s': (120, 68), 'm': (480, 270), 'l': (1920, 1080)}.items():
            out = img if tag == 'l' else img.resize((w, h), Image.LANCZOS)
            save(out, os.path.join(public, 'home-exports/v2', kit, f'{stem}-{tag}.webp'), 'WEBP', 55 if tag == 'l' else 40)

for n, name in enumerate(('cover', 'colours', 'type'), 1):
    img = Image.open(os.path.join(png, 'guide', f'g{n}.png')).convert('RGB')
    for w in (560, 1120):
        for ext, fmt in (('webp', 'WEBP'), ('avif', 'AVIF')):
            save(resized(img, w), os.path.join(public, 'hero-loop', f'book-{name}-{w}.{ext}'), fmt)
if not os.path.isdir(os.path.join(png, 'kit')):
    sys.exit(0)
img = Image.open(os.path.join(png, 'kit', 'ui-kit.png')).convert('RGB')
for w in (870, 1740):
    for ext, fmt in (('webp', 'WEBP'), ('avif', 'AVIF')):
        save(resized(img, w), os.path.join(public, 'hero-loop', f'ui-kit-{w}.{ext}'), fmt)

# The export cards (public/home-exports/uil4b-<name>-<width>.{webp,avif}): the Foundry palette page, the kit website's first screen
# and its In use section.
CARDS = {
    'brandkit-palette': (os.path.join(png, 'uil4b-foundry', 'p10.png'), (168, 320, 640)),
    'book-screen': (os.path.join(png, 'kit', 'book-screen.png'), (240, 500, 1000)),
    'kit-screen-light': (os.path.join(png, 'kit', 'kit-screen.png'), (210, 440, 880)),
}
for name, (src, widths) in CARDS.items():
    img = Image.open(src).convert('RGB')
    for w in widths:
        for ext, fmt in (('webp', 'WEBP'), ('avif', 'AVIF')):
            save(resized(img, w), os.path.join(public, 'home-exports', f'uil4b-{name}-{w}.{ext}'), fmt)

for path, size, cap, q in over:
    print('OVER', os.path.relpath(path, public), size, 'cap', cap, 'q', q)
print('done,', len(over), 'over')
