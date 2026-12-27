// One set of samples for every small picture of a tool: the header's menus, the dashboard, search and the homepage.
// Each is what the tool itself gives, so a picture never shows something the tool does not.
//
// Icon shapes are from Lucide (ISC), the same set the Icon Library credits.

// Names and ratios as Palette gives them for these five colours.
export const PALETTE = [
  ['Muted Botanica', '#2F6F5E', '5.9:1', '#fff'], ['Sun-Baked Saffron', '#F2C14E', '12.5:1', '#0f0f10'],
  ['Sun-Bleached Pistachio', '#8FB8A8', '9.5:1', '#0f0f10'], ['Warm Alabaster', '#F4F1EA', '18.6:1', '#0f0f10'], ['Raw Terrazzo', '#1D2B27', '14.7:1', '#fff'],
]

export const STOPS = [['#12332B', 0], ['#2F6F5E', 45], ['#F2C14E', 100]]

// Tint's own steps for #2563EB: step, colour, lightness.
export const TINT = [[50, '#F0F5FF', 97], [100, '#C6DAFF', 89], [200, '#9CBEFF', 80], [300, '#71A1FF', 72], [400, '#4681FE', 63], [500, '#2563EB', 55], [600, '#194FC8', 47], [700, '#0D3CA6', 40], [800, '#032A85', 33], [900, '#001865', 26], [950, '#000647', 19]]

// Black on each, rounded down as the tool rounds.
export const STATES = [['Error', '#EF4444', '5.5:1'], ['Warning', '#F59E0B', '9.7:1'], ['Success', '#22C55E', '9.2:1'], ['Information', '#3B82F6', '5.7:1']]

export const ICONS = [
  'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z', 'M11 3a8 8 0 100 16 8 8 0 000-16zM21 21l-4.35-4.35', 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 100 8 4 4 0 000-8z', 'M19 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zM16 2v4M8 2v4M3 10h18',
  'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z', 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6', 'M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z', 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0zM12 7a3 3 0 100 6 3 3 0 000-6z',
  'M12 2a10 10 0 100 20 10 10 0 000-20zM12 6v6l4 2', 'M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z', 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z', 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  'M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z', 'M3 18v-6a9 9 0 0118 0v6M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z', 'M13 2L3 14h9l-1 8 10-12h-9l1-8z', 'M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z',
]

export const EMOJI = ['😀', '😍', '😎', '🤔', '👋', '👍', '🙌', '👀', '🔥', '✨', '🎉', '🚀', '🌱', '☕', '🎨', '📌']

// A turned vase, worked out as a small mesh and shaded by which way each face looks.
export const VASE = (() => {
  const line = [[0, 0.5], [0.05, 0.62], [0.2, 0.86], [0.38, 0.98], [0.55, 0.86], [0.7, 0.56], [0.8, 0.4], [0.9, 0.42], [1, 0.56]]
  const around = 22
  const tilt = 0.34
  const at = (row, k) => {
    const [h, r] = line[row]
    const a = (k / around) * Math.PI * 2
    const x = r * Math.cos(a) * 0.62
    const z = r * Math.sin(a) * 0.62
    const y = h * 1.9 - 0.95
    return [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]
  }
  const faces = []
  for (let row = 0; row < line.length - 1; row += 1) {
    for (let k = 0; k < around; k += 1) {
      const p = [at(row, k), at(row, k + 1), at(row + 1, k + 1), at(row + 1, k)]
      const u = p[1].map((v, i) => v - p[0][i])
      const w = p[3].map((v, i) => v - p[0][i])
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]].map((v) => -v)
      const long = Math.hypot(...n)
      const [nx, ny, nz] = n.map((v) => v / long)
      const lit = Math.max(0, nx * -0.45 + ny * 0.55 + nz * 0.7)
      faces.push({ deep: p.reduce((sum, v) => sum + v[2], 0) / 4, lit: nz > 0 ? 0.3 + lit * 0.68 : 0.24, d: `M${p.map(([x, y]) => `${(100 + x * 92).toFixed(1)} ${(104 - y * 92).toFixed(1)}`).join('L')}Z` })
    }
  }
  return faces.sort((a, b) => a.deep - b.deep)
})()

export const SETS = [['Midnight Teal', '#222831', '#393E46', '#00ADB5', '#EEEEEE'], ['Terracotta Dusk', '#264653', '#2A9D8F', '#E9C46A', '#E76F51'], ['Forest Floor', '#1A4D2E', '#4F6F52', '#E8DFCA', '#F5EFE6'], ['Ocean Deep', '#0B2447', '#19376D', '#576CBC', '#A5D7E8']]

export const FILLS = [['Sunset Blaze', '135deg, #FF512F 0%, #F09819 100%'], ['Golden Hour', '120deg, #FF5F6D 0%, #FFC371 100%'], ['Mango Pulp', '90deg, #F09819 0%, #EDDE5D 100%'], ['Sand Dune', '100deg, #D1913C 0%, #FFD194 100%']]

export const TICK = 'M20 6L9 17l-5-5'
// 104 and 62 are the sizes, in KB, of the two files this site serves for the riders photo.
export const PHOTO_KB = { JPG: 104, WebP: 62 }
const CLAY = [232, 146, 104]
/** A face of the vase, as a colour. */
export const clay = (lit) => `rgb(${CLAY.map((v) => Math.round(v * Math.min(1, lit))).join(' ')})`
