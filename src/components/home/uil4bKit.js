// UI L4B's own brand kit: the one source for every demo and mini tool on the
// homepage. Nothing else in src/components/home types a brand colour, name,
// face or icon of its own.

export const BRAND = 'UI L4B'
export const KIT_NAME = 'UI L4B brand kit'
export const KIT_BUSINESS = 'A workspace for brand and UI kits'

// ── colour ──────────────────────────────────────────────────────────────────
export const BLUE = '#2A60E8'
export const INK = '#0F0F10'
export const IVORY = '#F5F5F2'
export const WHITE = '#FFFFFF'
// Derived from the app's own tokens, not new colours: the pressed blue and the
// hairline on Ivory.
export const BLUE_700 = '#1E40AF'
export const STONE = '#DAD8CF'

/** The four kit colours with their names and roles. */
export const KIT_COLOURS = [
  { name: 'L4B Blue', hex: BLUE, role: 'Action' },
  { name: 'Ink', hex: INK, role: 'Text' },
  { name: 'Ivory', hex: IVORY, role: 'Panel' },
  { name: 'White', hex: WHITE, role: 'Ground' },
]
export const COLOUR_NAMES = {
  [BLUE]: 'L4B Blue', [INK]: 'Ink', [IVORY]: 'Ivory', [WHITE]: 'White', [BLUE_700]: 'Blue 700',
}
/** The Palette Builder's five roles: the kit's four, then a deeper blue. */
export const PALETTE_SAMPLE = [BLUE, INK, IVORY, WHITE, BLUE_700]

// What the hero loop's palette shows: the five it opens on, then two presses of
// Randomise with blue locked. The two rolls are the Palette tool's own output
// (rollPalette, Auto, free) at the seeds beside them, their first colour held.
export const LOOP_ROLL_SEEDS = [27044, 20460]
export const LOOP_PALETTES = [
  [BLUE, '#1BA79F', '#B5CA4E', '#D9F2E7', '#112A1C'],
  [BLUE, '#E96D7A', '#03C3D9', '#EEFCFF', '#01353C'],
  [BLUE, '#01AA7D', '#FF759D', '#FFF8F7', '#63102F'],
]
/** One short word for each colour above, as a column is 132px wide at its narrowest. */
export const LOOP_NAMES = {
  [BLUE]: 'L4B Blue',
  '#1BA79F': 'Teal', '#B5CA4E': 'Lime', '#D9F2E7': 'Mint', '#112A1C': 'Pine',
  '#E96D7A': 'Coral', '#03C3D9': 'Sky', '#EEFCFF': 'Ice', '#01353C': 'Petrol',
  '#01AA7D': 'Jade', '#FF759D': 'Blush', '#FFF8F7': 'Cream', '#63102F': 'Wine',
}

export const hexToHsv = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  let h = 0
  if (d) h = 60 * (max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4)
  return [(h + 360) % 360, max ? d / max : 0, max]
}

// ── type ────────────────────────────────────────────────────────────────────
// Instrument Sans (SIL OFL), the Font Gallery's closest open face to the kit's
// grotesque. Mono is for literal values only.
export const TYPE = {
  family: 'Instrument Sans',
  stack: "'Instrument Sans', sans-serif",
  headingWeight: 600,
  meta: 'Sans · 8 styles',
  mono: 'Geist Mono',
  monoStack: "'Geist Mono', monospace",
}

// ── icons ───────────────────────────────────────────────────────────────────
// Phosphor Regular names. Their drawings live in try/uil4bIcons.js.
export const KIT_ICONS = [
  'palette', 'text-aa', 'shapes', 'image', 'export', 'swatches', 'eyedropper', 'squares-four',
  'magnifying-glass', 'bookmark-simple', 'lock-simple', 'arrow-up-right', 'file-arrow-down',
  'paint-brush', 'ruler', 'sparkle',
]
/** The icon the loop and the Icon Library tool search for first. */
export const ICON_SEARCH = 'palette'

// ── logo ────────────────────────────────────────────────────────────────────
// The symbol on a 323.6 x 200 box, as two paths. Files: public/brand/uil4b.
export const LOGO_VIEWBOX = '0 0 323.6068 200'
export const LOGO_PATHS = [
  'M0 0H100V123.6068A123.6068 123.6068 0 0 0 126.4331 200H76.3932A76.3932 76.3932 0 0 1 0 123.6068Z',
  'M125 0H177.7864A47.2136 47.2136 0 0 1 225 47.2136V125H276.3932A47.2136 47.2136 0 0 1 323.6068 172.2136V200H201.3932A76.3932 76.3932 0 0 1 125 123.6068Z',
]

// ── sample copy and files ───────────────────────────────────────────────────
// The page the loop's Type chapter sets, in the kit's own voice.
export const SAMPLE_PAGE = {
  lead: 'Palette, type and icons in one place, ready to export.',
  tagline: 'Build the kit once. Use it everywhere.',
  hint: 'Set the heading face, then read it at the size people will see it.',
}
export const STYLE_GUIDE_FILE = 'ui-l4b-style-guide.html'
// The Font Gallery tool's sample words (short enough for a 40px row) and the
// File Converter tool's sample file name.
export const FONT_SAMPLE = 'Build the kit once.'
export const CONVERTER_FILE = 'ui-l4b-sample-photo.png'
export const HOME_PAGE_LABEL = 'UI L4B homepage'

// The sample photo the alt-text and converter demos use. File names, alt text
// and the files in public/home-bookmarks and public/home-try change together.
export const PHOTO = {
  key: 'white-wall',
  file: 'white-wall.jpg',
  alt: 'A street lamp’s shadow on a white and blue wall with black shutters',
  altKeys: ['shadow', 'white', 'blue', 'shutters'],
}
