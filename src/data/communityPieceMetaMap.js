// Title and description for each built-in showcase piece's own page,
// /community/<id>, and each built-in maker's profile, /u/<handle>.
// routeMetaMap.js spreads these in, which is what gives each page a
// prerendered shell, a rewrite and a sitemap entry. Kept as plain data
// so the entry bundle does not pull in the showcase's images;
// tests/unit/community-piece-routes.test.js holds it to communityShowcase.js.
const PIECES = [
  ['uil4b-foundry-cover', 'Brand guide cover (Foundry)', 'UI L4B brand guide cover in the Foundry kit'],
  ['uil4b-palette', 'Colour palette (Toolbook)', 'UI L4B colour page, L4B Blue, Ink, Ivory and White with their values'],
  ['uil4b-kit-screen', 'Kit screen (Toolbook)', 'A UI L4B screen built from its own UI kit'],
  ['uil4b-fieldwork-cover', 'Brand guide cover (Fieldwork)', 'UI L4B brand guide cover in the Fieldwork kit'],
  ['uil4b-icon-set', 'Icon set (Toolbook)', 'UI L4B icon set page from the Toolbook kit'],
  ['uil4b-foundry-typefaces', 'Typefaces (Foundry)', 'UI L4B typefaces page in the Foundry kit'],
  ['uil4b-book-screen', 'Brand book (Toolbook)', 'UI L4B brand book page from the Toolbook kit'],
  ['uil4b-fieldwork-palette', 'Colour fields (Fieldwork)', 'UI L4B colour page in the Fieldwork kit'],
  ['uil4b-style-guide', 'Style guide (Toolbook)', 'UI L4B style guide page, portrait'],
  ['uil4b-foundry-device', 'Device page (Foundry)', 'UI L4B device page in the Foundry kit'],
]

const MAKERS = [
  ['uil4b', 'UI L4B', 'Sample brand guides, UI kit screens, icons and palettes by UI L4B, a workspace for brand and UI kits.'],
]

export const COMMUNITY_PIECE_TITLES = Object.fromEntries([
  ...PIECES.map(([id, name]) => [`/community/${id}`, `${name} | UI L4B`]),
  ...MAKERS.map(([handle, name]) => [`/u/${handle}`, `${name} community profile | UI L4B`]),
])

export const COMMUNITY_PIECE_DESCRIPTIONS = Object.fromEntries([
  ...PIECES.map(([id, , what]) => [`/community/${id}`, `${what}. A sample piece in the UI L4B community showcase.`]),
  ...MAKERS.map(([handle, , about]) => [`/u/${handle}`, about]),
])
