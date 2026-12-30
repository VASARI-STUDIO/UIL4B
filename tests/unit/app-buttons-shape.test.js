// EVERY BUTTON IS A PILL, AND AN ICON-ONLY SQUARE BUTTON IS A CIRCLE.
//
// One token carries the shape: --btn-radius, set to --radius-pill in :root.
// The .btn and .ui-pill families and the tool layout's buttons read it, and so
// does every page rule that shapes a button. A 999px radius on a square box is
// a circle, so icon-only buttons need nothing extra. Inputs, selects, cards,
// panels and menus keep their own radii; search bars and pill toolbars are
// pills too, pinned by pill-shapes-source.test.js.
//
// The sweep below reads every class the JSX puts on a <button> (or on an
// element with role="button", or a link whose class names a btn / cta / pill),
// finds every stylesheet rule whose subject carries one of them, and fails on
// a corner radius that is not the pill — unless the class is in KEEP, which
// names what it is instead of a button. A new button class is a pill by
// default; a new exception has to be written into KEEP with its reason.
//
// Also pins the accent fill of the shared families (--accent-fill, never a
// legacy literal or a text member).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const ROOT = process.cwd()
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const css = stripCss(read('src/styles/global.css'))

const walk = (dir, ext) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const rel = path.join(dir, e.name)
  return e.isDirectory() ? walk(rel, ext) : ext.test(e.name) ? [rel] : []
})

/** Every declaration block whose selector list names `sel` exactly. */
function blocksFor(sel, source = css) {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(?:^|[},])\\s*${esc}(?=[,{:])[^{}]*\\{([^}]*)\\}`, 'gm')
  return [...source.matchAll(re)].map((m) => m[1])
}

// Classes on button elements that are not drawn as buttons, by what they are.
const KEEP = {
  // All tools on the dashboard is a picture tile in the tool row, the same shape as the tools beside it.
  dashboardTile: ['ws-go'],
  // The project rows in the last homepage export card: a list inside one rounded panel, at the panel's corner less its padding.
  homeProjects: ['hx-row'],
  // the header's destination links draw the current page as a square-cornered 2px bar under the label (a mark, not a button shape)
  activeBar: ['pnav-dest-link'],
  // colour swatches and swatch triggers: the sample is the control (a Contrast Checker swatch is the
  // colour chip with its role name under it, in one 10px-cornered target)
  // (sc-alert and sc-error-detail: a whole sample message that opens its colour, so it keeps the message's 14px corners)
  swatch: ['sc-alert', 'sc-error-detail', 'cc-swatch', 'cpk-trigger', 'cpk-dropper', 'cpk-swatch', 'cpk-preset', 'grd-stop-swatch', 'emoji-skin-btn', 'tt-cell', 'tt-note', 'uh-card-pick', 'emoji-cell'],
  // rows in a menu, list or popover
  row: ['plb-menu-item', 'plb-sc-row', 'plb-varrow', 'plb-varrow-main', 'plb-varrow-cmp', 'plb-tint-row', 'plb-ctx-item', 'ied-pj',
    'ig-rail-item', 'igp-pick-row', 'svt-item', 'pop-item', 'pnav-pop-item', 'pnav-sheet-row', 'stc-save-item', 'settings-suggest-item',
    'tl-menu-row', 'fgd-menu-item', 'ic-acc-head', 'ic-menu-row', 'arc-select-btn', 'arc-opt', 'pvd-opt',
    // the export dialog's rail: one row per kind of export, like the preview dialog's; its tab bar, page thumbnails and template cards are square-cornered picks
    'xd-type', 'xd-tab', 'xd-gal-b', 'xd-thumb', 'xd-tpl-card',
    // the phone homepage's four tool rows: a full-width name that opens a panel; its corners only show in the focus outline
    'pho-row',
    // the export-kit menu: kit cards and page thumbnails are picture picks, and its option tiles are square-cornered toggles, not pill buttons
    'xk-card', 'xk-tile', 'xk-pg',
    // The clear layer over an opened page: it has the page's own corners, so its focus ring follows them.
    'xk-grow',
    // the template card's shared class
    'xd-theme-opt',
    // the /tools brand kit entry on phones: a button drawn as one of the map's tool rows (.tm-row, a link), same 12px row corners
    'tm-kit-row',
    // the preview dialog's State menu: one row per state in a popover or sheet, like pvd-opt
    'pvd-state',
    // the preview dialog's legend: a role chip and its "+N more" are 8px-cornered chips in one row, drawn flat
    'pvd-chip', 'pvd-more',
    // semantic colour page: accordion and disclosure rows, and a menu row
    'stc-rb-toggle', 'stc-pt-toggle', 'stc-mi',
    // the Gradient Generator's stop list: the select area of a stop row
    'grd-stop-select',
    // the shared menu's rows (8px in the popover, 12px in the phone sheet) and the sheet's separate Cancel block (16px, a row-sized block)
    'v3m-i', 'v3m-cancel',
    // a nearest-colour row (swatch, name, closeness): a list row at 8px, like its loading, locked and failed siblings
    'plb-match-btn',
    // a Font Pair suggestion: one full-width list row (pair, family, reason) whose hover wash has soft corners
    'fpr-card-apply',
    // the dashboard's "New project, room for one more" row tile: a 12px-cornered tile in the minis row,
    // a button because it starts the guide
    'db-gt',
    // a Type Scale step: one full-width list row (name, size, specimen) whose hover and selected washes have soft 12px corners
    'tsc-row',
    // the Font Gallery More sheet's Project row: one full-width row (icon, name, caret) drawn at 12px
    'fg-more-proj-row',
    // the Font Pair More sheet's Save row: icon and label in a full-width row with a soft hover wash. Only
    // that sheet rule squares the trigger off; the dock's Save trigger stays a pill
    'svt-trigger',
    // the V3 project page's export rows: one full-width list row (icon, kind, note, caret) at 12px
    'pjv-xr',
    // the V3 project page's text buttons (Open, Copy, Cancel) sit inside list rows with a 4px hover wash
    'pjv-tb',
    // the V3 library action sheet: each action is a full-width 8px row, and Cancel is its own row-sized
    // block under them, like v3m-cancel
    'lbry-act-row', 'lbry-act-cancel',
    // the gallery preview popup's colour and stop rows: one full-width copy row (swatch, hex, detail) at 8px
    'gpd-row',
    // the gallery preview's phone More sheet: each extra action is one full-width 12px row, like the library action sheet rows
    'gpg-sheet-item',
    // the icon library's Pack popover rows: one full-width option, switch or nav row at the shared menu row corner (8px), like pop-item
    'ibub-row'],
  // selectable cards and tiles
  card: ['cc-pair', 'fc-card', 'fc-frame', 'fbd-tile', 'lang-tile', 'aipg-preset', 'arc-ratio-card', 'exp-fmt',
    'fg-card-open', 'arc-stat', 'stc-bundle',
    // the icon editor's size-rail cell is a tile (the icon at its size, the number under it), a line-style
    // tile is a card (the icon in that style, its name and note), a Similar tile is a card, and a Styles
    // tile is a card holding one style's drawing and name. Its buttons, chips and icon buttons are pills
    // and are swept like any other button.
    // The phone jump row (Stroke, Line style, Rotate, Code) is four 12px tonal fields with a label over a value.
    // An Ends cell is one tile of the 3x3 cap and join grid, drawing that pairing.
    'ied-cell-s', 'ied-tile', 'ied-sim', 'ied-sty-tile', 'ied-jb', 'ied-mx-cell',
    // an export template choice without a thumbnail is a bordered card holding its name and description
    'exp-tpl-tile',
    // a Gradient Generator preset is a tile: swatch, name and use, in one bordered card
    'grd-preset',
    // a Contrast Checker legend chip is a tile of three lines (test name, threshold, pass or fail), like cc-pair
    'cc-lg-chip',
    // a locked prompt card: a button (signed-out) or a link (Pro) drawn as the card it stands in for
    'pl-card',
    // the homepage's folder tiles on the phone board, its piece chips, its screenshot thumbnails and the icon grid's cells
    'bmp-fold', 'hx-pc', 'hsc-open', 'ht-ic-t',
    // an onboarding font pair: a radio drawn as a 64px card (pair name, then its fonts) in a list of three
    'ob-pair',
    // the project icon picker: each choice is a 12px tile holding one icon
    'uh-iconpick-btn',
    // the project's own icon on its page: a picture tile like an app icon, pressed to choose another
    'uh-iconpick-now',
    // a palette or gradient gallery tile's open button: a transparent hit area over the whole tile, at the tile's 16px corner
    'vpt-open',
    // the homepage kit viewer's export pages: a page and its filmstrip thumbnail are buttons that
    // open the page; each is a small picture of an exported page, cornered like the page (6px, 3px)
    'kb-page', 'kb-th'],
  // fields drawn as inputs or selects
  field: ['typ-picker-trigger', 'snapv-value', 'rc-dim', 'menu-select-trigger', 'tl-select',
    // the From image dialog's mood sheet button at narrow widths: a select-style trigger showing the current mood
    'plb-imgmoodbtn',
    // the preview dialog's phone dock: select-style triggers (the current scene, Colours) that open a sheet, 12px as the board
    'pvd-dock-btn',
    // the colour picker's Copy: it sits in the tools row with the value field, the notation select and
    // the eyedropper, and takes their field corner so the row reads as one instrument
    'cpk-copy'],
  // underline and folder tabs, and the phone tab bar's items
  tab: ['pl-tab', 'fdx-tab', 'pnav-tab'],
  // a segment inside a tray of segments: the tray carries the outer shape, each segment its own inner radius
  segment: ['hx-seg',
    // the Gradient Generator's Preview place and Fill style trays: each option is a 7px segment inside the tray's 10px outer corner
    'grd-ctx-opt'],
  // the two halves of one split button: together they draw a single pill, so each keeps its
  // outer corners round and squares the edge where they meet (.ied-ft .dl-main / .dl-more)
  split: ['dl-main', 'dl-more'],
  // a switch track, drawn by its own geometry
  switch: ['toggle-switch', 'aipg-rule'],
  // the Converter's tool rail: a rail tab is an icon over its label in a 12px-cornered cell, like
  // ig-rail-item, and its More sheet's rows are full-width list rows at the same corner
  rail: ['fc-rail-tab', 'fc-rail-sheet-item'],
  // previews of the user's own design system, drawn at the user's radius
  preview: ['uis-demo-button', 'uis-scene-tab',
    // semantic preview frame: sample product UI at the scene's local radii
    'sc-try', 'sc-chipbtn'],
  // a state modifier the sweep reads off the phone tab bar's buttons; it is not a button, and the
  // walkthrough bar's current-step indicator (.bkit-step.is-current::before) is a bar on a pseudo-element.
  // A rule that also names a real button class is still checked through that class.
  state: ['is-current'],
  // a full-width list row in the preview frame's scene list: a row, not a pill
  // and the Palette page's menu rows, which light up as a row inside the menu's 16px corner
  listRow: ['ps-tab', 'pal-mi'],
  // the Palette board: a column's colour code is large text with a faint 10px hover box, an Explore tile is a
  // picture of a palette over its name, and Cancel under a phone menu is a second card at the menu's own 16px corner
  paletteBoard: ['pal-hex', 'pal-tile', 'pal-cancel'],
  // the Gradient tool's drawn shapes: picture tiles that are the sample itself, colour swatches, full-width
  // menu and settings rows, the cross inside a stop row, the right half of the split Random button, and the
  // phone's bottom-row cells (an icon over its label, like fc-rail-tab)
  gradient: ['grd-ps-tile', 'grd-fill-tile', 'grd-sw', 'grd-chip', 'grd-menu-item', 'grd-gen-lockbtn', 'grd-st-end', 'grd-bar-tune', 'grd-m'],
}
const KEEP_SET = new Set(Object.values(KEEP).flat())
// Menu rows that reuse the filter-chip class inside a filter menu, and the Learn index's Clear search:
// a 40px square with 10px corners inside the 12px-cornered search field (index spec, Learn tools row).
// The V3 library filter sheet reuses the filter class for its 48px full-width option rows.
// The header's current page and open menu are tabs joined to the page or panel below, not buttons.
// Contrast on phones: Text and Background are drawn as fields, a dot and a code in a 12px box.
// The Contrast preview's Parts sheet: each part is one full-width list row, at the same 12px corner as the scene rows.
const KEEP_CONTEXT = ['.pnav-dest.is-active', '.pnav-dest.is-open', '.cc .cc-phone-actions', '.ctd .ps-sheet-chips', '.lbry-filtermenu', '.srf .lidx-tools .lbry-search-clear', '.lbry-sheet-body .lbry-filters']
// The sales pages are built to their own drawn radii.
const SALES_SHEETS = new Set(['spectrum.css', 'spectrum-tools.css', 'spectrum-chrome.css', 'pricing.css'])

const PILL = /^(999px|9999px|var\(--radius-pill\)|var\(--btn-radius\)|var\(--radius-control\)|50%)(\s*!important)?$/

function buttonClasses() {
  const found = new Set()
  for (const f of walk('src', /\.jsx?$/)) {
    const src = read(f)
    for (const m of src.matchAll(/<(button|Link|a|NavLink|label)\b([^>]*?)>/gs)) {
      const cm = /className=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\}|\{([^}]*)\})/.exec(m[2])
      if (!cm) continue
      const raw = cm[1] || cm[2] || cm[3] || cm[4] || ''
      const names = [...raw.matchAll(/[a-z][a-z0-9]*(?:-[a-z0-9]+)+|\bbtn\b/g)].map((x) => x[0])
      const isButton = m[1] === 'button' || /role="button"/.test(m[2]) || names.some((n) => /btn|cta|pill/.test(n))
      if (isButton) names.forEach((n) => found.add(n))
    }
  }
  return found
}

/** Splits a selector list on commas that sit outside any parentheses. */
function topLevelSplit(sel) {
  const out = []
  let depth = 0
  let from = 0
  for (let i = 0; i < sel.length; i++) {
    if (sel[i] === '(') depth++
    else if (sel[i] === ')') depth--
    else if (sel[i] === ',' && depth === 0) { out.push(sel.slice(from, i)); from = i + 1 }
  }
  out.push(sel.slice(from))
  return out
}

function nonPillButtonRules(classes) {
  const res = [...classes].map((c) => [c, new RegExp(`\\.${c.replace(/[-]/g, '\\-')}(?![\\w-])`)])
  const out = []
  for (const f of walk('src/styles', /\.css$/)) {
    if (SALES_SHEETS.has(path.basename(f))) continue
    const code = stripCss(read(f))
    for (const m of code.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const sel = m[1].trim()
      if (sel.startsWith('@')) continue
      const r = /border-radius\s*:\s*([^;}]+)/.exec(m[2])
      if (!r || PILL.test(r[1].trim())) continue
      // A ring or overlay drawn on ::before / ::after takes its host's corners with `inherit`; the host
      // is swept through its own rule, so the overlay is a pill exactly when the button is.
      if (r[1].trim() === 'inherit' && topLevelSplit(sel).every((one) => /::(before|after)\s*$/.test(one.trim()))) continue
      for (const one of sel.split(',')) {
        if (KEEP_CONTEXT.some((c) => one.includes(c))) continue
        const parts = one.replace(/::?[\w-]+(\([^)]*\))?/g, '').trim().split(/\s*[\s>+~]\s*/)
        const subject = parts[parts.length - 1] || ''
        const hit = res.find(([c, re]) => re.test(subject) && !KEEP_SET.has(c))
        if (hit) out.push(`${f}: ${one.trim().replace(/\s+/g, ' ')} { border-radius: ${r[1].trim()} }`)
      }
    }
  }
  return out
}

test('the readers find what they are about (positive control)', () => {
  assert.ok(blocksFor('.btn').length >= 1, '.btn not found in global.css')
  assert.ok(blocksFor('.ui-pill').length >= 1, '.ui-pill not found')
  const classes = buttonClasses()
  assert.ok(classes.size > 150, `only ${classes.size} button classes read from the JSX`)
  for (const c of ['btn', 'tl-btn', 'db-go', 'pnav-act', 'pnav-export', 'pnav-avatar-btn']) assert.ok(classes.has(c), `${c} was not read as a button class`)
})

test('the button token is the pill, and the base families read it', () => {
  const root = /:root\{[^}]*--btn-radius:([^;]+);/.exec(css)
  assert.ok(root, ':root does not declare --btn-radius')
  assert.equal(root[1].trim(), 'var(--radius-pill)')
  assert.doesNotMatch(css, /\[data-rounding="[a-z]+"\]\{[^}]*--btn-radius/, 'the rounding preference must not un-pill a button')
  const radius = (sel) => blocksFor(sel).map((b) => (b.match(/border-radius:([^;]+)/) || [])[1]).filter(Boolean)
  assert.deepEqual(radius('.btn'), ['var(--btn-radius)'])
  assert.deepEqual(radius('.btn-s'), ['var(--btn-radius)'])
  assert.deepEqual(radius('.ui-pill'), ['var(--btn-radius)'])
  const tl = stripCss(read('src/styles/pages/tool-layout.css'))
  const tlBtn = /:is\(\.tl, \.tl-sheet-layer\) \.tl-btn \{([^}]*)\}/.exec(tl)
  assert.ok(tlBtn, 'the tool layout button rule was not found')
  assert.match(tlBtn[1], /border-radius:\s*var\(--btn-radius\)/, 'ToolButton is not a pill')
})

test('no rule shapes a button as anything but a pill or a circle', () => {
  const found = nonPillButtonRules(buttonClasses())
  assert.deepEqual(found, [], 'a button rule sets a non-pill radius; use var(--btn-radius), or add the class to KEEP with its reason')
})

test('the shared accent fills read the derived family, never --accent-strong or --accent-fg', () => {
  const sels = ['.btn-accent', '.btn-primary', '.ui-pill-accent', '.bill-banner-cta', '.global-feedback-btn']
  for (const sel of sels) {
    const blocks = blocksFor(sel)
    assert.ok(blocks.length > 0, `${sel} has no rule; renamed? update this test, do not let it go vacuous`)
    for (const b of blocks) {
      assert.doesNotMatch(b, /--accent-strong|--accent-fg|--brand\b/, `${sel} paints with a legacy literal: {${b.slice(0, 120)}}`)
    }
  }
  const rest = blocksFor('.btn-accent').join(';')
  assert.match(rest, /background:var\(--accent-fill\)/, '.btn-accent rests on --accent-fill')
  assert.doesNotMatch(rest, /background:var\(--accent-(mid|text|bright)\)/, '.btn-accent fills with a TEXT member of the family')
  assert.match(rest, /color:var\(--accent-ink\)/, '.btn-accent labels with --accent-ink')
})
