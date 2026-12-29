// The images the Palette Builder and Contrast Checker previews show.
//
// Every file under public/previews/<folder>/ is one entry here, with its credit,
// and the same entry is written out in public/previews/CREDITS.md. A test
// (tests/unit/preview-assets.test.js) fails on a file with no entry and on an
// entry with no licence, so an image cannot arrive uncredited.
//
// A recolourable image is a neutral render with a mask beside it: the mask is a
// greyscale-and-alpha PNG that is opaque where the palette's colour goes, and
// it is tinted at render time, so
// one file serves every palette. A fixed image has no mask and is never tinted.
//
// A vector asset (a map) is a set of monochrome SVG layers that share one viewBox,
// <file>.svg per layer name in `vector.layers`. The example paints each layer with a
// palette colour through CSS mask-image, so the layers flip with the mode and the
// palette like any other part of the scene. It has no sized files, mask or placeholder.
//
// A canvas asset is a photograph the page repaints pixel by pixel. `canvas.files` are the pictures the painter
// reads. It holds its own size on the page, so it has no sized files, mask or placeholder.
//
// Plain data, no React.

export const PREVIEW_ASSETS = {
  'can-wing': {
    folder: 'kettlebird',
    // Drawn on a canvas by RealCan.jsx: the cut-out, and its map (printed area, name and light, side by side).
    canvas: { files: ['wing.webp', 'wing-map.webp'] },
    width: 468,
    height: 1200,
    alt: 'A tall drinks can with a raised wing pattern and the name Kettlebird',
    recolourable: false,
    credit: {
      source: 'Generated',
      author: 'Generated with Google Flow',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Cut out, scaled to 1200 pixels tall, with a second picture holding the printed area, the name and the light on the metal, so the preview can repaint it in any colour. The metal lid and base are never repainted.',
    },
  },
  'can-steam': {
    folder: 'kettlebird',
    // Drawn on a canvas by RealCan.jsx: the cut-out, and its map (printed area, name and light, side by side).
    canvas: { files: ['steam.webp', 'steam-map.webp'] },
    width: 467,
    height: 1200,
    alt: 'A tall drinks can with a raised feather and steam pattern and the name Kettlebird',
    recolourable: false,
    credit: {
      source: 'Generated',
      author: 'Generated with Google Flow',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Cut out, scaled to 1200 pixels tall, with a second picture holding the printed area, the name and the light on the metal, so the preview can repaint it in any colour. The metal lid and base are never repainted.',
    },
  },
  'can-sunrise': {
    folder: 'kettlebird',
    // Drawn on a canvas by RealCan.jsx: the cut-out, and its map (printed area, name and light, side by side).
    canvas: { files: ['sunrise.webp', 'sunrise-map.webp'] },
    width: 467,
    height: 1200,
    alt: 'A tall drinks can with a raised pattern of a sun with feathers for rays and the name Kettlebird',
    recolourable: false,
    credit: {
      source: 'Generated',
      author: 'UI L4B, over a can generated with Google Flow',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'The metal, rim, base and light are the first can\'s; the raised sunrise pattern was drawn for UI L4B with code. Cut out, scaled to 1200 pixels tall, with a second picture holding the printed area, the name and the light on the metal, so the preview can repaint it in any colour. The metal lid and base are never repainted.',
    },
  },
  'can-tray': {
    folder: 'kettlebird',
    // Drawn on a canvas by CanPack.jsx: the tray and its shadow, then the cans, then the tray's front wall.
    canvas: { files: ['tray-back.webp', 'tray-front.webp'] },
    width: 1200,
    height: 741,
    alt: 'An open cardboard tray with the Kettlebird name on its front',
    recolourable: false,
    credit: {
      source: 'Render',
      author: 'Tray made for UI L4B in Blender; cardboard surface Cardboard002 by ambientCG',
      licence: 'CC0 1.0',
      url: 'https://ambientcg.com/a/Cardboard002',
      changes: 'The surface was made paler and used on a tray built for UI L4B, with the sample brand\'s own logo printed on it.',
    },
  },
  'night-pitch': {
    folder: 'kettlebird',
    file: 'pitch',
    widths: [1080, 2160],
    width: 2160,
    height: 1125,
    alt: 'Players running across a wet football pitch at night, under one floodlight',
    recolourable: false,
    placeholder: 'data:image/webp;base64,UklGRkgAAABXRUJQVlA4IDwAAACQAQCdASoQAAgAA4BaJQBOgBgpxpAA/vaTi3/sAR1nXMtoGBmMQZRZJOeQmzkeYRv+8XrvoeTskYatgAA=',
    credit: {
      source: 'Photo',
      author: 'Abigail Keenan, via StockSnap',
      licence: 'CC0 1.0',
      url: 'https://stocksnap.io/photo/soccer-field-5FKA3VHPRW',
      changes: 'Cropped at the edges, and resized to 1080 and 2160 pixels wide.',
    },
  },
  'coot-tha-osm': {
    folder: 'ridgeline',
    // Painted back to front: bush and parks, water, streets, then paths.
    vector: { layers: ['park', 'water', 'roads', 'paths'] },
    // The viewBox every layer shares.
    width: 1200,
    height: 970,
    alt: 'A map of Mt Coot-tha in Brisbane: bushland and parks, creeks, streets and walking tracks',
    recolourable: false,
    credit: {
      source: 'Map',
      author: 'OpenStreetMap contributors',
      licence: 'Open Database Licence (ODbL) 1.0',
      url: 'https://www.openstreetmap.org/copyright',
      changes: 'Streets, tracks, bushland, parks and water for the Mt Coot-tha area, simplified and redrawn as four single-colour layers. The route drawn over it was found on the same tracks, with ground heights from NASA SRTM (public domain), read through OpenTopoData.',
    },
  },
  'card-front': {
    folder: 'card',
    // The base name of the sized files: <file>-<width>.avif and .webp.
    file: 'card-front',
    widths: [640, 1080],
    // The pixel size of the largest file; the smaller ones keep its proportions.
    width: 1428,
    height: 827,
    alt: 'A brushed-metal payment card with a chip and a contactless symbol',
    // The card's face is the part the palette colours, grooves of the symbol included, so they stay a dark engraving in any colour; the chip is left out of the mask and stays gold. The corners are transparent.
    recolourable: true,
    mask: 'card-front-mask.png',
    // 16px wide, blurred, as a data URI: the first frame while the file loads.
    placeholder: 'data:image/webp;base64,UklGRmYAAABXRUJQVlA4WAoAAAAQAAAADwAACAAAQUxQSBgAAAABUNS2EcMfctsbzw0gIiZAWWROxzvJKAJWUDggKAAAANABAJ0BKhAACQADgFolpAACnbfvKIeAAP72Sp4DBpOTp+RNMeo8gAA=',
    credit: {
      source: 'Generated',
      author: 'Generated with OpenAI image generation via Codex CLI',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Cropped to the card with its corners made transparent, brightened so the face reads as a neutral light grey (the chip keeps its own colour and the contactless grooves are deepened), resized to 640 and 1080 pixels wide, and a mask of the face made from it.',
    },
  },
  'ferry-morning': {
    folder: 'ferry',
    file: 'ferry-morning',
    widths: [640, 1080],
    width: 1672,
    height: 941,
    alt: 'A cream and green harbour ferry pulling away from a sandstone wharf on calm water in the early morning',
    recolourable: false,
    placeholder: 'data:image/webp;base64,UklGRkIAAABXRUJQVlA4IDYAAADQAQCdASoQAAkAA4BaJZQAAxZfLMk4AAD+9kiF/6ItpYzyUFWCjScnSLfCLxd/2qDIO3xnAAA=',
    credit: {
      source: 'Generated',
      author: 'Generated with OpenAI image generation via Codex CLI',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Two small shapes on the upper deck and in the wheelhouse glass painted out, saturation lowered by a tenth, highlights held under 97 percent, and resized to 640 and 1080 pixels wide.',
    },
  },
  'ferry-morning-portrait': {
    folder: 'ferry',
    file: 'ferry-morning-portrait',
    widths: [480, 752],
    width: 752,
    height: 940,
    alt: 'A cream and green harbour ferry pulling away from a sandstone wharf on calm water in the early morning, cropped upright',
    recolourable: false,
    placeholder: 'data:image/webp;base64,UklGRmAAAABXRUJQVlA4IFQAAADQAwCdASoQABQAPu1kqk4ppaQiMAgBMB2JZwDE2CHfrXCHIn1QDwwA/uqK5kkFXupXhgQCHqgemjaCiIKJb4yrDND/tslGPwPfrkCHkQ4Ded87gAA=',
    credit: {
      source: 'Generated',
      author: 'Generated with OpenAI image generation via Codex CLI',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'The upright 4 by 5 crop of the same picture, with the same retouching and grade, resized to 480 and 752 pixels wide.',
    },
  },
  'overshirt-front': {
    folder: 'overshirt',
    file: 'overshirt-front',
    widths: [640, 1080],
    width: 1080,
    height: 1350,
    alt: 'A relaxed linen overshirt with an open collar, two chest pockets with flaps and tan buttons, seen from the front',
    // The fabric is the part the palette colours; the buttons are left out of the mask and stay natural tan.
    recolourable: true,
    mask: 'overshirt-front-mask.png',
    placeholder: 'data:image/webp;base64,UklGRlAAAABXRUJQVlA4IEQAAACwAwCdASoQABQAPu1krU6ppaSiMAgBMB2JaQAAUrS5E7d723n2AAD+8eDFmrD6jbGLh7bWBVL31mEfQKD0bhhuIAAAAA==',
    credit: {
      source: 'Generated',
      author: 'Generated with OpenAI image generation via Codex CLI',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Cropped to 4:5 and resized to 640 and 1080 pixels wide; fabric toned to a neutral grey with its light lifted so a colour multiplied onto it reads close to itself; the sweep, the shadow under the hem, the buttons and their holes left out of the mask.',
    },
  },
  'overshirt-back': {
    folder: 'overshirt',
    file: 'overshirt-back',
    widths: [640, 1080],
    width: 1080,
    height: 1350,
    alt: 'The same linen overshirt seen from the back, with the yoke seam, centre pleat and button cuffs',
    // The fabric is the part the palette colours; the buttons are left out of the mask and stay natural tan.
    recolourable: true,
    mask: 'overshirt-back-mask.png',
    placeholder: 'data:image/webp;base64,UklGRk4AAABXRUJQVlA4IEIAAADQAwCdASoQABQAPu1qrU8ppiQiMAgBMB2JaQAAW/EomJ+CsgrJFQAA/vN+VpKUouWvrqBUziUZKCYEOnZr2MTAAAA=',
    credit: {
      source: 'Generated',
      author: 'Generated with OpenAI image generation via Codex CLI',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Cropped to 4:5 and resized to 640 and 1080 pixels wide; fabric toned to a neutral grey with its light lifted so a colour multiplied onto it reads close to itself; the sweep, the shadow under the hem and the buttons left out of the mask.',
    },
  },
  'overshirt-pocket': {
    folder: 'overshirt',
    file: 'overshirt-pocket',
    widths: [640, 1080],
    width: 1080,
    height: 1350,
    alt: 'A close view of a chest pocket flap with its tan button and topstitching on grey linen',
    // The fabric is the part the palette colours; the buttons are left out of the mask and stay natural tan.
    recolourable: true,
    mask: 'overshirt-pocket-mask.png',
    placeholder: 'data:image/webp;base64,UklGRlAAAABXRUJQVlA4IEQAAACwAwCdASoQABQAPu1iqU2ppaOiMAgBMB2JaQAAW+uMdL1QkPcY/AD+6nm6cUNynx4yksk1D9WqVD7i7N2/fGApIaAAAA==',
    credit: {
      source: 'Generated',
      author: 'Generated with OpenAI image generation via Codex CLI',
      licence: 'Generated image, made for UI L4B; no person depicted',
      url: '',
      changes: 'Cropped to 4:5 and resized to 640 and 1080 pixels wide; fabric toned to a neutral grey with its light lifted so a colour multiplied onto it reads close to itself; the buttons left out of the mask.',
    },
  },
}

export const EXTENSIONS = ['avif', 'webp']

/** The public URL of one sized file of an asset. */
export const assetUrl = (asset, width, ext) => `/previews/${asset.folder}/${asset.file}-${width}.${ext}`

/** The public URL of an asset's mask. */
export const maskUrl = (asset) => `/previews/${asset.folder}/${asset.mask}`

/** A srcset string for one format: "<url> 640w, <url> 1080w". */
export const srcSet = (asset, ext) => asset.widths.map((w) => `${assetUrl(asset, w, ext)} ${w}w`).join(', ')

/** The public URL of one layer of a vector asset. */
export const layerUrl = (asset, layer) => `/previews/${asset.folder}/${layer}.svg`

/** The path, relative to public/previews/, of every file an asset owns. */
export function assetFiles(asset) {
  if (asset.vector) return asset.vector.layers.map((l) => `${asset.folder}/${l}.svg`)
  if (asset.canvas) return asset.canvas.files.map((f) => `${asset.folder}/${f}`)
  const files = []
  for (const w of asset.widths) for (const ext of EXTENSIONS) files.push(`${asset.folder}/${asset.file}-${w}.${ext}`)
  if (asset.mask) files.push(`${asset.folder}/${asset.mask}`)
  return files
}
