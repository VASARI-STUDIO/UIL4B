"""Packs the Kettlebird 12-pack tray for the Palette preview, which stands the repainted cans in it (CanPack.jsx).

  python scripts/previews/pack-tray.py <folder holding back.png, front.png and where.json>

It writes public/previews/kettlebird/tray-back.webp (the tray and its shadow on the floor) and tray-front.webp (its front
wall, with the soft dark line it makes on the cans), and prints where each row of cans stands."""
import json, sys
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT, WIDTH = sys.argv[1], 'public/previews/kettlebird', 1200
where = json.load(open(f'{SRC}/where.json'))
LEFT, TOP, RIGHT, FOOT = 130, 337, 2330, 1515            # the part of the render that is kept
k = WIDTH / (RIGHT - LEFT)
size = (WIDTH, round((FOOT - TOP) * k))
layers = {n: Image.open(f'{SRC}/{n}.png').convert('RGBA') for n in ('back', 'front')}

back = np.asarray(layers['back']).astype(float)
wall = np.asarray(layers['front'])[..., 3] > 128
rows, cols = np.where(wall.any(1))[0], np.where(wall.any(0))[0]
x, y = np.arange(back.shape[1]), np.arange(back.shape[0])
# The shadow thins out with distance from the tray, and is gone well before the picture's edge.
away = np.maximum(np.maximum(cols[0] - x, x - cols[-1]), 0) / 190
back[..., 3] *= np.where(back[..., 3] < 248, .62 * np.clip(1 - away, 0, 1) ** 1.7, 1)
# Where the front wall meets the floor, and where the cans go down behind it, it is darker.
floor = np.zeros(back.shape[:2])
floor[rows[-1] - 6:rows[-1] + 7, cols[0] + 6:cols[-1] - 6] = 150
soft = np.zeros(back.shape[:2])
soft[rows[-1] - 30:rows[-1] + 14, cols[0] + 10:cols[-1] + 14] = 70
blur = lambda a, by: np.asarray(Image.fromarray(a.astype('uint8')).filter(ImageFilter.GaussianBlur(by)), float)
floor = np.maximum(blur(floor, 6), blur(soft, 18))
over = Image.fromarray(np.dstack([np.zeros((*floor.shape, 3)), floor]).astype('uint8'), 'RGBA')
under = Image.alpha_composite(over, Image.fromarray(back.astype('uint8'), 'RGBA'))
lip = np.zeros(back.shape[:2])
r = where['cans'][0][3] - where['cans'][0][4]
left, right = where['cans'][0][2] - r * .19, where['cans'][5][2] + r * .19
rise = np.clip(1 - (rows[0] + 8 - y) / 62, 0, 1) ** 2 * (y <= rows[0] + 8) * 105
lip[:, round(left):round(right)] = rise[:, None]
shade = Image.fromarray(np.dstack([np.zeros((*lip.shape, 3)), lip]).astype('uint8'), 'RGBA')
front = Image.alpha_composite(shade, layers['front'])
for name, im in (('tray-back', under), ('tray-front', front)):
    im.crop((LEFT, TOP, RIGHT, FOOT)).resize(size, Image.LANCZOS).save(f'{OUT}/{name}.webp', quality=80, method=6, alpha_quality=85)
print('size', size)
for row in range(2):
    c = [w for w in where['cans'] if w[0] == row]
    print('row', row, 'x', round((c[0][2] - LEFT) * k, 1), 'step', round((c[1][2] - c[0][2]) * k, 1), 'foot', round((c[0][3] - TOP) * k, 1), 'height', round((c[0][3] - c[0][4]) * k / .988, 1))
