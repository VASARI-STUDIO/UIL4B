// Builds the can 09 image set for the Kettlebird plate (src/components/palette/scenes/CanPlate.jsx).
//
//   node scripts/previews/build-can-09.mjs --src <09-source.png> --masks <folder> --map <09-map.json>
//
// --src    the photo, 16:9, at least 2048 wide (it is downscaled to 2048, never upscaled)
// --masks  a folder holding the hand-cut greyscale masks of each VISIBLE white band (white = band,
//          overlaps already cut): band-left.png, band-centre.png, band-right.png, and group-alpha.png
//          (the three cans and their contact shadow, with alpha)
// --map    JSON { "cans": [ { "key": "can-2", "flavour": "SECOND WIND", "band": { "name": "left" },
//          "mark": { "x", "y", "w", "h" } }, ... ] } in 2048 x 1152 source px, back to front
//
// Writes public/previews/kettlebird/09-*.webp and src/components/palette/scenes/can09-map.json, the file
// whose presence turns CanPlate from a neutral box into the photo. The masks and the map are the one
// manual step; everything else is derived. Needs `sharp` (not a dependency yet: npm i -D sharp).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(root, 'public', 'previews', 'kettlebird')
const MAP_OUT = path.join(root, 'src', 'components', 'palette', 'scenes', 'can09-map.json')
const W = 2048
const H = 1152
const MW = 1024
const MH = 576
const PHONE = { left: 352, top: 0, width: 1344, height: 1152 }
const BANDS = ['left', 'centre', 'right']
const Q = 80

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []))
const die = (msg) => { console.error(`build-can-09: ${msg}`); process.exit(1) }

let sharp
try { sharp = (await import('sharp')).default } catch { die('sharp is not installed (npm i -D sharp, then run again)') }
if (!args.src || !args.masks || !args.map) die('usage: --src <photo> --masks <folder> --map <map.json>')
for (const f of [args.src, args.map]) if (!fs.existsSync(f)) die(`missing ${f}`)
for (const n of [...BANDS.map((b) => `band-${b}.png`), 'group-alpha.png']) {
  if (!fs.existsSync(path.join(args.masks, n))) die(`missing mask ${path.join(args.masks, n)}`)
}
const map = JSON.parse(fs.readFileSync(args.map, 'utf8'))
if (!Array.isArray(map.cans) || map.cans.length !== 3) die('map.cans must list the three cans, back to front')
for (const c of map.cans) {
  if (!c.key || !BANDS.includes(c.band?.name) || !['x', 'y', 'w', 'h'].every((k) => Number.isFinite(c.mark?.[k]))) die(`bad map entry for ${c.key}`)
}

fs.mkdirSync(OUT, { recursive: true })
const meta = await sharp(args.src).metadata()
if (!meta.width || meta.width < W) die(`the source is ${meta.width} px wide; it must be at least ${W}`)
if (Math.abs(meta.width / meta.height - 16 / 9) > 0.01) die('the source must be 16:9')

// The photo at 2048 wide, kept as a buffer so every crop and size starts from the same pixels.
const base = await sharp(args.src).resize(W, H, { fit: 'fill' }).toBuffer()
const webp = (img, name, opts = {}) => img.webp({ quality: Q, ...opts }).toFile(path.join(OUT, name))

for (const w of [720, 1080, 1440, 2048]) await webp(sharp(base).resize(w), `09-plate-${w}.webp`)
const phone = () => sharp(base).extract(PHONE)
for (const w of [390, 780, 1170]) await webp(phone().resize(w), `09-plate-phone-${w}.webp`)

// Band masks, one greyscale raw buffer each (also kept to build the shade and spec layers).
const masks = {}
for (const b of BANDS) {
  const img = sharp(path.join(args.masks, `band-${b}.png`)).resize(MW, MH, { fit: 'fill' }).greyscale().raw()
  masks[b] = await img.toBuffer()
  await sharp(masks[b], { raw: { width: MW, height: MH, channels: 1 } }).webp({ lossless: true }).toFile(path.join(OUT, `09-band-${b}.webp`))
}
const union = Buffer.alloc(MW * MH)
for (const b of BANDS) for (let i = 0; i < union.length; i++) union[i] = Math.max(union[i], masks[b][i])

// Shade: the photo's own luminance inside the bands, levelled so the brightest band white is 255;
// white everywhere else, so it multiplies to nothing. Spec: the top 4% of band luminance on black,
// feathered 2 px.
const lum = await sharp(base).resize(MW, MH).greyscale().raw().toBuffer()
const inBand = []
for (let i = 0; i < lum.length; i++) if (union[i] > 127) inBand.push(lum[i])
if (!inBand.length) die('the band masks are empty')
inBand.sort((a, b) => a - b)
const peak = inBand[inBand.length - 1]
const cut = inBand[Math.floor(inBand.length * 0.96)]
const shade = Buffer.alloc(lum.length, 255)
const spec = Buffer.alloc(lum.length, 0)
for (let i = 0; i < lum.length; i++) {
  if (union[i] <= 127) continue
  shade[i] = Math.min(255, Math.round((lum[i] / peak) * 255))
  if (lum[i] >= cut) spec[i] = lum[i]
}
const raw1 = { raw: { width: MW, height: MH, channels: 1 } }
await sharp(shade, raw1).webp({ quality: Q }).toFile(path.join(OUT, '09-shade.webp'))
await sharp(spec, raw1).blur(1).webp({ quality: Q }).toFile(path.join(OUT, '09-spec.webp'))
await sharp(path.join(args.masks, 'group-alpha.png')).resize(W, H, { fit: 'fill' }).webp({ lossless: true }).toFile(path.join(OUT, '09-group-alpha.webp'))

fs.writeFileSync(MAP_OUT, `${JSON.stringify({ source: { width: W, height: H }, phoneCrop: PHONE, cans: map.cans }, null, 2)}\n`)
console.log(`build-can-09: wrote ${fs.readdirSync(OUT).filter((f) => f.startsWith('09-')).length} images to ${path.relative(root, OUT)} and ${path.relative(root, MAP_OUT)}`)
