"""Packs the Kettlebird cans for the Palette preview, which repaints them in the browser (RealCan.jsx).

  python scripts/previews/pack-cans.py <folder holding wing/, steam/ or sunrise/> [names, if not all]

Each can becomes two files in public/previews/kettlebird/:
  <can>.webp       the silver can, cut out
  <can>-map.webp   three grey pictures side by side: the printed area, the curved name with its sun, and the light softened
                   for under the letters. Grey and side by side, not in colour channels, because lossy WebP
                   halves the detail of colour and would blur the letters.
It prints the brightness that counts as flat print for each can: `ref` in canPaint.js."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = sys.argv[1], 'public/previews/kettlebird'
HEIGHT = 1200
BOX = {'wing': (190, 215, 910, 2060), 'steam': (160, 55, 940, 2060), 'sunrise': (160, 55, 940, 2060)}
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
for can, box in BOX.items():
    if sys.argv[2:] and can not in sys.argv[2:]:
        continue
    name_mask = '06_name_mask_plain' if os.path.exists(f'{SRC}/{can}/06_name_mask_plain.png') else '06_name_mask'  # no small print
    photo = Image.open(f'{SRC}/{can}/01_cutout.png').convert('RGBA')
    mask = lambda name: Image.open(f'{SRC}/{can}/{name}.png').convert('RGBA').getchannel('A')
    grey = np.asarray(photo.convert('RGB'), float).mean(2) / 255
    ref = np.percentile(grey[np.asarray(mask('02_print_mask'), float) > 229], 62)
    shade = lin(np.clip(grey / ref * .8, 0, 1.4)) / lin(np.array(.8))
    soft = Image.fromarray((np.clip(shade, 0, 2) * 127.5).astype('uint8')).filter(ImageFilter.GaussianBlur(14))
    w = round((box[2] - box[0]) * HEIGHT / (box[3] - box[1]))
    fit = lambda im: im.crop(box).resize((w, HEIGHT), Image.LANCZOS)
    strip = Image.new('L', (w * 3, HEIGHT))
    for i, part in enumerate((mask('02_print_mask'), mask(name_mask), soft)):
        strip.paste(fit(part), (w * i, 0))
    fit(photo).save(f'{OUT}/{can}.webp', quality=80, method=6, alpha_quality=90)
    strip.convert('RGB').save(f'{OUT}/{can}-map.webp', quality=82, method=6)
    print(can, w, HEIGHT, 'ref', round(float(ref), 4), [os.path.getsize(f'{OUT}/{can}{x}.webp') // 1024 for x in ('', '-map')], 'KB')
