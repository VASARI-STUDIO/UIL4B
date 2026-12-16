// What the Export menu needs to draw the four guideline kits, in one place: the kits in menu order, each kit's page names, the sample
// company its sample pictures show, and which pages lead the wall. The ids are src/data/exportThemes.js's; the server sends the page
// ids and count of a customer's book, and a test holds the counts here to those.
//
//   lead   the one big page of the wall (a page number, from 1)
//   three  the pages shown with it on a phone
//   loud   strong pages, best first; first   quiet pages to show early. Pages in neither list follow, in book order.
//   sample the kit's own sample company's book, by page number; own   a customer's book, by page ID (the same pages, less the ones that
//          only suit the sample). A customer's book is as long as what they have filled in, so nothing here assumes a position:
//          ownBook() writes the picks down by id, and bookFor() turns them into numbers for the book the server says it drew.
//
// The sample pictures are public/export-kits/<kit>/<shape>/pNN.webp (shape: 16x9 or a4p) and the sample websites
// public/previews/kits/<kit>.html, both made by scripts/build-export-kit-samples.mjs.

/** A customer's book as written down here: picks by page id, names as { id: name } (written 'id:Name|id:Name'). */
function ownBook(b) {
  const names = {}
  b.names.split('|').forEach((p) => { const i = p.indexOf(':'); names[p.slice(0, i)] = p.slice(i + 1) })
  return Object.freeze({ ...b, names: Object.freeze(names) })
}

/**
 * The book the stage draws, as page numbers from 1. A kit's sample book is already numbers and comes back as it is. A customer's book is
 * turned into numbers by the ids the server sent (its order is the book's); a pick whose page is not in the book is skipped, the lead
 * falls to the first loud page that is there, and `three` is topped up from the loud ones. `names` has one name per page.
 */
export function bookFor(kit, ids) {
  if (!Array.isArray(ids) || !ids.length) return kit.sample
  const at = (id) => ids.indexOf(id) + 1
  const list = (a) => (a || []).map(at).filter((n) => n > 0)
  const o = kit.own
  const loud = list(o.loud)
  const lead = [at(o.lead), ...loud].find((n) => n > 0) || 1
  const three = [...new Set([...list(o.three), ...loud])].filter((n) => n !== lead).slice(0, 3)
  return { lead, three, loud, first: list(o.first), names: ids.map((id) => o.names[id] || '') }
}

export const KIT_MENU = Object.freeze([
  Object.freeze({
    id: '45-uil4b', slug: 'toolbook', name: 'Toolbook', sampleBrand: 'UI L4B',
    sample: {
      lead: 4, three: [6, 10, 20],
      loud: [20, 6, 19, 22, 8, 10, 16, 12, 18, 3, 9, 1],
      first: [17, 11, 15, 5, 18, 2],
      names: 'Cover|About|The mark, opener|The mark|Construction|The mark on colours|Misuse|Colour, opener|Colours|Colour roles|Type|Expression, opener|Device|Voice|Words|In use, opener|Social|Email|Slides|Partners|Files|Contact'.split('|'),
    },
    own: ownBook({
      lead: 'mark', three: ['mark-grounds', 'colour-roles', 'co-brand'],
      loud: ['co-brand', 'mark-grounds', 'slides', 'open-colour', 'colour-roles', 'open-in-use', 'open-expression', 'email', 'open-mark', 'palette', 'cover'],
      first: ['social', 'type', 'construction', 'about'],
      names: 'cover:Cover|about:About|open-mark:The mark, opener|mark:The mark|construction:Construction|mark-grounds:The mark on colours|misuse:Misuse|open-colour:Colour, opener|palette:Colours|colour-roles:Colour roles|type:Type|open-expression:Expression, opener|device:Device|open-in-use:In use, opener|social:Social|email:Email|slides:Slides|co-brand:Partners|files:Files',
    }),
  }),
  Object.freeze({
    id: '38-foundry', slug: 'foundry', name: 'Foundry', sampleBrand: 'Quarterday',
    sample: {
      lead: 5, three: [10, 16, 26],
      loud: [10, 16, 26, 14, 6, 9, 29, 18, 4, 25],
      first: [13, 2, 28, 3, 17, 21],
      names: 'Cover|Contents|Who we are|The mark, opener|The mark|Lockups on each ground|Space|Misuse|Tokens, opener|Colours|Colour system|Colour pairs|Tints|Typefaces|Type scale|Weights|Grid|Parts, opener|Device|Type in use|States|Money|Voice|Words|In use, opener|Digital|Print|Social|Imagery|Assets|Summary|Contact'.split('|'),
    },
    own: ownBook({
      lead: 'mark', three: ['weights', 'pairs', 'social'],
      loud: ['weights', 'pairs', 'imagery', 'palette', 'social', 'digital', 'faces', 'versions', 'open-logo'],
      first: ['tints', 'device', 'grid', 'contents', 'who'],
      names: 'cover:Cover|contents:Contents|who:Who we are|open-logo:The mark, opener|mark:The mark|versions:Lockups on each ground|space:Space|misuse:Misuse|open-tokens:Tokens, opener|palette:Colours|system:Colour system|pairs:Status colours|tints:Tints|faces:Typefaces|scale:Type scale|weights:Weights|grid:Grid|open-parts:Parts, opener|device:Components|open-use:In use, opener|digital:Digital|social:Social|imagery:Imagery|assets:Assets|summary:Summary',
    }),
  }),
  Object.freeze({
    id: '42-fieldwork', slug: 'fieldwork', name: 'Fieldwork', sampleBrand: 'Fernhook',
    sample: {
      lead: 9, three: [6, 11, 22],
      loud: [6, 22, 15, 24, 18, 11, 5, 28, 32, 14, 1, 20, 35],
      first: [25, 33, 21, 17, 19, 26],
      names: 'Cover|Contents|Summary|Who we are|Brand, opener|Lines|Voice|Words|Logo, opener|The mark|Versions|Space|Misuse|Graphics, opener|From one step to the meter|Grid|Imagery|Colour, opener|Colours|Colour system|Tints|Colour pairs|Proportion|Type, opener|Typefaces|Type scale|Type in use|In use, opener|Report|Print|Digital|Terminal|Social|Assets|Contact'.split('|'),
    },
    own: ownBook({
      lead: 'social', three: ['lines', 'pairs', 'versions'],
      loud: ['lines', 'pairs', 'versions', 'tints', 'imagery', 'device', 'who', 'cover', 'open-graphic', 'open-use'],
      first: ['faces', 'palette', 'assets', 'system', 'contents'],
      names: 'cover:Cover|contents:Contents|who:Who we are|open-brand:The line, opener|lines:The line|open-logo:Mark, opener|mark:Construction|versions:Lockups|space:Clear space|misuse:Misuse|open-graphic:Pattern, opener|device:Pattern|imagery:Pictures|open-colour:Colour, opener|palette:Colours|system:Colour system|tints:Ramps|pairs:Status colours|proportion:Shares of use|open-type:Type, opener|faces:Typefaces|scale:Type scale|open-use:In use, opener|social:Outdoors|assets:Assets',
    }),
  }),
  Object.freeze({
    id: '43-daybook', slug: 'daybook', name: 'Daybook', sampleBrand: 'Marlow Studio',
    sample: {
      lead: 15, three: [24, 8, 21],
      loud: [24, 21, 8, 18, 7, 10, 22, 3, 1, 25],
      first: [16, 4, 23, 5, 26, 6],
      names: 'Cover|Contents|Who we are|The mark|Colours|Colour pairs|Tone scale|Type|Type roles|Space|Misuse|Stamp|Status labels|Labels|Bags|Boxes|Job sheet|Price board|Receipt|Stationery|Merch|Uniform|Signs|Door and window|Social|Booking|Newsletter|Event|Rules|Files|Contact'.split('|'),
    },
    own: ownBook({
      lead: 'bags', three: ['merch', 'type', 'status'],
      loud: ['merch', 'type', 'status', 'window', 'pairs', 'tone-scale', 'who', 'space', 'cover'],
      first: ['signs', 'mark', 'uniform', 'socials', 'palette', 'newsletter'],
      names: 'cover:Cover|contents:Contents|who:Who we are|mark:The mark|palette:Colours|pairs:Colour tags|tone-scale:Five steps|type:Type|type-roles:Type roles|space:Space|misuse:Misuse|stamp:Stamp|status:Status labels|labels:Labels|bags:Bags|boxes:Boxes|job-sheet:Job sheet|price-board:Price board|receipt:Receipt|stationery:Stationery|merch:Merch|signs:Signs|window:Window|uniform:Uniform|socials:Social|booking:Booking|newsletter:Email|event:Event|rules:Rules|files:Files',
    }),
  }),
])

/** What is not launched yet. Each is off; the menu reads these and draws nothing for an off switch. */
export const KIT_SWITCHES = Object.freeze({ customSize: false, variations: false, a4Landscape: false })

/** The page shapes the menu offers, as the server names them, and the folder their sample pictures sit in. */
export const KIT_SHAPES = Object.freeze({
  '16x9': Object.freeze({ folder: '16x9', w: 1280, h: 720, label: '16:9' }),
  'a4-portrait': Object.freeze({ folder: 'a4p', w: 794, h: 1123, label: 'A4' }),
})

export const kitByTheme = (theme) => KIT_MENU.find((k) => k.id === theme) || null
export const kitPageIds = (theme) => { const k = kitByTheme(theme); return k ? k.sample.names.map((_, i) => i + 1) : [] }

/** The sandbox of the website's frame: its own script runs and it may save files, and nothing else. Never allow-same-origin. */
export const SITE_FRAME_SANDBOX = 'allow-scripts allow-downloads'
/** The book's frame: no permissions at all (the document holds no script). */
export const BOOK_FRAME_SANDBOX = ''

/** Where the sample pictures and websites are served from. */
export const samplePageUrl = (kit, shape, n) => `/export-kits/${kit.slug}/${KIT_SHAPES[shape].folder}/p${String(n).padStart(2, '0')}.webp`
export const sampleSiteUrl = (kit) => `/previews/kits/${kit.slug}.html`
