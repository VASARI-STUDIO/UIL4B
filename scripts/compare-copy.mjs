// The comparison pages: /compare/coolors and /compare/guideit.
//
// Source: handover/26_stage1_docs_2026_12_12/05_seo/02_copy/COMPARE-AND-LEARN.md,
// Part 1, with every row, sentence and answer the copy marked UNVERIFIED left
// out. Realtime Colors is on HOLD (its site returned 402 on 12 Dec 2026) and has
// no page. Competitor facts come from the competitor's own public pages, read on
// 12 Dec 2026 and linked in `sources`; nothing here says a rival is good or bad,
// popular or not. What UI L4B does is what the code did on 12 Dec 2026:
//   Palette Builder            src/pages/PaletteBuilder.jsx (8 free columns; FROM_IMAGE_LIVE is false)
//   Contrast Checker           src/pages/ContrastChecker.jsx
//   Tint tool                  src/pages/TintTool.jsx (9, 11 or 13 steps, 50 to 950)
//   Type Scale, Gradients      src/pages/TypeScale.jsx, GradientGenerator.jsx
//   HTML brand book, no CMYK   src/config/planFacts.js, src/utils/appBundle.js
// No price, no trial length, no plan split: the gates are not live, so the one
// cost row points at /plans and says nothing more.
//
// One module, three readers, so the words cannot drift: scripts/page-shell.mjs
// (the hidden shell text and FAQPage data), scripts/og-tool-cards.mjs (the share
// card) and src/pages/Compare.jsx (the visible page). Plain data, no imports,
// parseable by bare Node.

const CHECKED = '12 December 2026'

export const COMPARE = {
  coolors: {
    route: '/compare/coolors',
    rival: 'Coolors',
    h1: 'UI L4B and Coolors, compared',
    // Share card: the name and the one line printed under it.
    card: { name: 'UI L4B vs Coolors', promise: 'Two colour toolkits, side by side' },
    opener: 'Pick Coolors if you want to browse and generate palettes, pull colours from a photo, or work from a Figma, Adobe, Chrome or iOS app. Pick UI L4B if you are building an interface and want the colours, tints, contrast fixes, type scale and fonts in one place, in the browser, with no account to build and copy. Both have a contrast checker and a palette generator. The table shows where they differ.',
    sources: [
      ['Coolors home page', 'https://coolors.co/'],
      ['Coolors pricing and tools list', 'https://coolors.co/pricing'],
      ['Coolors contrast checker', 'https://coolors.co/contrast-checker'],
    ],
    rows: [
      ['What it is', 'A palette generator and colour toolkit. Its own page: “Generate or browse beautiful color combinations for your designs”.', 'A web toolkit for interface colour, type, icons and file conversion.'],
      ['Palette generator', 'Yes.', 'Yes, from one seed colour, with a live UI preview. Free palettes hold up to 8 colours.'],
      ['Pull colours from an image', '“Image Picker”.', 'Not live. The “From image” button is switched off.'],
      ['Contrast checker', 'Yes: “Calculate the contrast ratio of text and background colors.”', 'Yes. Tests normal text AA 4.5:1 and AAA 7:1, large text AA 3:1 and AAA 4.5:1, and interface parts at 3:1, and offers the nearest colours that pass.'],
      ['Tint and shade scale, 50 to 950', 'Tailwind colours tool: “Create and preview your tailwind palettes on real UI designs”.', 'Yes. 9, 11 or 13 steps, named 50 to 950, spaced by perceived lightness or evenly.'],
      ['Type scale and font pairing', 'Not in its Tools menu on 12 December. It lists “Free Fonts” under Discover.', 'Type scale generator with CSS, Tailwind and SCSS output, plus font pairing and a Google Fonts gallery.'],
      ['Gradients', 'Gradient maker and gradient palettes.', 'Linear, radial, conic and mesh gradients; copy the CSS or a Tailwind class.'],
      ['Apps and plugins', 'iOS app, Figma plugin, Adobe extension and Chrome extension.', 'Runs in the browser.'],
      ['AI', '“Color Bot”: “Chat with our AI-powered bot and get color suggestions”.', 'An alt text generator, which needs a free account. No colour chatbot.'],
      ['Export', 'A palette export dialog that lists PDF, image, CSS, ASE and SVG.', 'CSS variables and hex copy are free with no account. A palette image download needs a free account.'],
      ['Cost', 'Free use plus a paid plan: “Unlock all the features of Coolors, remove ads and support an indie dev.”', 'Free tools and a Pro plan. What each covers is on the plans page.'],
      ['File converter, icons, emoji, alt text', 'Image converter, photo editor and collage maker. No icon or emoji library listed.', 'Image, video and 3D converters that run in the browser, an icon library, an emoji library and an alt text generator.'],
    ],
    pickRival: [
      'You want to browse a set of existing palettes for ideas.',
      'You want to extract a palette from a photo.',
      'You work inside Figma, Adobe or Chrome and want the plugin or extension.',
      'You want a quick palette for a poster or a social post, not an interface.',
    ],
    pickUs: [
      'You are building a website or app and want one place for the palette, the 50 to 950 tints, the status colours and the contrast fixes.',
      'A contrast pair fails and you want the nearest passing colour, applied in one click.',
      'You also need a type scale and a font pair to go with the colours.',
      'You want to build and copy without making an account.',
    ],
    faq: [
      ['Is UI L4B a free alternative to Coolors?', 'It is a free alternative for building and copying an interface palette, tints, contrast fixes, type scales and fonts, with no account needed to build and copy. It is not a like-for-like replacement: Coolors has image extraction and apps, and we do not. What each side charges for is on their own pricing pages.'],
      ['Does UI L4B have a contrast checker like Coolors?', 'Yes. It tests the WCAG levels for normal text, large text and interface parts, and suggests the nearest colours that pass. Coolors has one too.'],
      ['Can I get colours from a photo in UI L4B?', 'Not at the moment. The feature is switched off. Coolors offers an Image Picker.'],
    ],
    // [href, label] — the page ends with these, and the tools link back here.
    tools: [
      ['/create/palette', 'Palette Generator'],
      ['/create/contrast', 'Contrast Checker'],
      ['/create/tint', 'Tint Scale Generator'],
      ['/create/type-scale', 'Type Scale Generator'],
    ],
  },
  guideit: {
    route: '/compare/guideit',
    rival: 'Akrivi Guideit',
    h1: 'UI L4B and Akrivi Guideit, compared',
    card: { name: 'UI L4B vs Guideit', promise: 'Brand guidelines, two ways' },
    opener: 'Pick Guideit if you design in Adobe Illustrator and want an editable, print-ready brand guidelines document made from your logo, fonts and colours. Pick UI L4B if you do not use Illustrator, or if you need the colour, type and accessibility work for an interface behind the guidelines. Guideit is a paid Illustrator plugin. UI L4B runs in the browser. They overlap in only one place: the brand guideline file.',
    sources: [
      ['Akrivi Guideit', 'https://www.akrivi.studio/guideit'],
      ['Guideit help: how to use the brand guidelines generator', 'https://akrivi.helpscoutdocs.com/article/41-how-to-use-brand-guidelines-generator'],
    ],
    rows: [
      ['What it is', 'A paid Adobe Illustrator plugin, sold as “Brand Guidelines” in Akrivi Studio.', 'A browser toolkit with exports.'],
      ['Where it runs', 'Illustrator 2021 to 2027 on macOS and Windows, “best on macOS”.', 'In the browser. No Adobe licence needed.'],
      ['How it works', 'Generates a guidelines document in Illustrator from your logos, fonts and colours.', 'You build the palette, type and icons in the tools, then export.'],
      ['Output', 'An editable Illustrator document, in single or multi-page templates.', 'Export kits, including an HTML brand book that works offline, with the brand kit of colour, type and icon files inside.'],
      ['Colours', 'HEX, RGB and CMYK codes, extracted from logos.', 'Palette, tint, semantic colour and contrast tools. No CMYK in the colour bundle. No colour extraction from a logo.'],
      ['Typography', 'Font, size and line height per level, as layout settings.', 'Type scale generator, font pairing and a font gallery.'],
      ['Accessibility checks', 'None seen on its pages. That is “not seen”, not “does not exist”.', 'A WCAG contrast checker.'],
      ['Free to try', 'No free tier or trial seen on its page. It also needs Adobe Illustrator.', 'The tools are free to build and copy with no account. Pro is on the plans page.'],
      ['Other tools', 'Sister tools for logo grids, logo presentations, bento grids and logo exports.', 'Converters, icons, emoji, aspect ratio and Learn guides.'],
    ],
    pickRival: [
      'You are a designer in Illustrator and want an editable document you can lay out and print.',
      'You want CMYK values. We do not output them.',
      'You want a hosted Brand Hub link to share.',
    ],
    pickUs: [
      'You do not use Illustrator, or do not want to pay for Adobe as well.',
      'You need accessible colours and a type scale for a website or app, as well as the guideline file.',
      'You want to try it before you pay, with no install.',
    ],
    faq: [
      ['Is there a free alternative to Guideit?', 'UI L4B is a browser-based option with free tools. It does not edit a document the way Illustrator does. Guideit’s pages show no free tier.'],
      ['Do I need Adobe Illustrator for UI L4B?', 'No. It runs in the browser. Guideit needs Illustrator.'],
      ['Can UI L4B make a brand guidelines document?', 'It makes export kits, including an HTML brand book that works offline. It does not make an editable Illustrator file.'],
      ['Does UI L4B give CMYK values for print?', 'No. The colour bundle states CMYK and PMS values are left out, because converting from RGB without a colour profile can give values a printer rejects. Guideit lists CMYK codes.'],
    ],
    tools: [
      ['/create/palette', 'Palette Generator'],
      ['/create/contrast', 'Contrast Checker'],
      ['/create/type-scale', 'Type Scale Generator'],
      ['/create/font-pair', 'Font Pairing tool'],
    ],
  },
}

export const COMPARE_CHECKED = CHECKED
// The page's content column in px, centred: read by the page and by its prerendered shell.
export const COMPARE_COLUMN = 960

const norm = (p) => {
  const s = String(p || '/').split('?')[0].split('#')[0].toLowerCase()
  return s.length > 1 ? s.replace(/\/+$/, '') : s
}

/** Every comparison route, in order. */
export const COMPARE_ROUTES = Object.freeze(Object.values(COMPARE).map((c) => c.route))

/** The comparison slug a route belongs to, or undefined. */
export const compareSlugFor = (route) => {
  const m = /^\/compare\/([^/]+)$/.exec(norm(route))
  return m && COMPARE[m[1]] ? m[1] : undefined
}



/** The share card of a comparison route, in the shape cardFor() returns, or undefined. */
export function compareCardFor(route) {
  const slug = compareSlugFor(route)
  if (!slug) return undefined
  const c = COMPARE[slug]
  return { id: `compare-${slug}`, file: `tools/compare-${slug}.png`, alt: `${c.card.name} on UI L4B: ${c.card.promise}.` }
}

/** The links a comparison page ends with, as `[href, label]`. */
export const compareLinks = (slug) => COMPARE[slug].tools

/** Comparison pages that a tool links to, from the tools' own list above: `[href, label]`. */
export function comparesForTool(toolSlug) {
  const href = `/create/${toolSlug}`
  return Object.values(COMPARE)
    .filter((c) => c.tools.some(([h]) => h === href))
    .map((c) => [c.route, `${c.card.name}, compared`])
}
