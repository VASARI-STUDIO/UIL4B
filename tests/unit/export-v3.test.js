import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  EXPORT_FORMATS, assertFormatsCoherent, assertGroupsCoherent, groupFormats, isGroupPro,
  proOnlyFormats, documentFormats, unbuiltFormats,
} from '../../src/config/exportFormats.js'
import { formatFileName, hasFormatFile } from '../../src/utils/exportFileName.js'
import { EXPORT_TEMPLATES, assertTemplatesCoherent } from '../../src/config/exportTemplates.js'
import {
  DEFAULT_PRESET, EXPORT_TYPES, LAST_PICK_KEY, exportLocation, galleryPick, needsNetwork,
  BUSY_NOUN, FREE_START, busyLabel, freeWayOut, pickIsFree, presetFromGalleryPick, readLastPick, readLastTheme, resolvePreset, resolveUpgradeTarget, startFor, storeLastPick,
} from '../../src/config/dialogExport.js'
import { defaultThemeId, pickerTheme, themedFile } from '../../src/config/exportThemePicker.js'
import { FREE_KIT } from '../../src/data/exportThemes.js'
import { GALLERY_CHECKOUT, GALLERY_DESIGNS, GALLERY_FORMATS, normalisePick } from '../../src/utils/kitGalleryPick.js'
import { codeFileName, CODE_FILES, isCodeFile, buildCodeFile } from '../../src/utils/codeFiles.js'

const memory = () => {
  const m = new Map()
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }
}
const allCategories = EXPORT_TYPES.flatMap((t) => t.categories)
const SEMANTIC_SHEET = ['semantic-sheet', 'semantic-sheet-pdf']
// FREE_KIT is null for now, so the free-kit paths of the dialog helpers are driven by passing a real kit id as their `freeKit`.
const KIT = '42-fieldwork'

// ── The dialog's lists ──────────────────────────────────────────────────────

test('every live format is in exactly one category, and no category lists a format that is not live', () => {
  const live = EXPORT_FORMATS.filter((f) => f.live).map((f) => f.id)
  assert.deepEqual([...live].sort(), ['android-compose', 'android-xml', 'app-bundle', 'book', 'book-html', 'book-png', 'contrast', 'contrast-json', 'css', 'guidelines', 'guidelines-html', 'guidelines-png', 'html', 'ios-swift', 'jpeg', 'json', 'kit', 'md', 'png', 'scss', 'semantic-sheet', 'semantic-sheet-pdf', 'style-guide', 'style-guide-html', 'style-guide-md', 'tailwind', 'tailwind-v3', 'tokens-studio'])
  for (const id of live) {
    const homes = allCategories.filter((c) => c.files.includes(id))
    assert.equal(homes.length, 1, `${id} is in ${homes.length} categories`)
  }
  for (const c of allCategories) {
    for (const id of c.files) assert.ok(live.includes(id), `${c.id} lists ${id}, which is not a live format`)
  }
})

test('the rail is Branding, UI, Image and Code, each with its sub-category tabs', () => {
  assert.deepEqual(EXPORT_TYPES.map((t) => t.id), ['branding', 'ui', 'image', 'code'])
  assert.deepEqual(EXPORT_TYPES.map((t) => t.name), ['Branding', 'UI', 'Image', 'Code'])
  assert.deepEqual(EXPORT_TYPES.map((t) => t.categories.map((c) => c.id)), [
    ['slides', 'book', 'guide'],
    ['kit', 'apps'],
    ['guide-image', 'book-pages', 'semantic-sheet'],
    ['tokens', 'frameworks', 'native', 'contrast'],
  ])
  const ids = allCategories.map((c) => c.id)
  assert.equal(new Set(ids).size, ids.length, 'a category id repeats')
})

test('a category is Pro when every one of its files is, and the first file is the default', () => {
  for (const c of allCategories) {
    const formats = c.files.map((id) => EXPORT_FORMATS.find((f) => f.id === id))
    // Slides is the one exception: its files are Pro in most themes and free in two, so the Theme step decides and the row carries no tag.
    if (c.id === 'slides') {
      assert.equal(c.pro, false, 'the slides row is decided by its theme, so it is not marked Pro')
      continue
    }
    assert.equal(c.pro, formats.every((f) => f.pro), `${c.id} tier differs from src/config/exportFormats.js`)
    assert.equal(formats.some((f) => f.pro) && !c.pro, false, `${c.id} mixes Pro and free files`)
  }
  assert.equal(DEFAULT_PRESET.file, EXPORT_TYPES[0].categories[0].files[0])
})

test('a category with a layout step reads a real template list, and files in a row share its category', () => {
  for (const c of allCategories) {
    if (c.layouts) assert.ok(Object.hasOwn(EXPORT_TEMPLATES, c.layouts), `${c.id} layouts ${c.layouts} is not an export template list`)
  }
  assert.deepEqual(allCategories.filter((c) => c.layouts).map((c) => c.layouts), ['guidelines', 'book', 'kit', 'book'])
  // The three Pro files of the book (split over the Brand book and Book pages tabs) and the two of the slides are one row each in exportFormats.js.
  const book = [...EXPORT_TYPES[0].categories[1].files, ...EXPORT_TYPES[2].categories[1].files]
  assert.deepEqual(groupFormats('book').map((f) => f.id).sort(), [...book].sort())
  assert.deepEqual(groupFormats('guidelines').map((f) => f.id), EXPORT_TYPES[0].categories[0].files)
})

test('the HTML variants pass the coherence asserts and answer to the same wall as their document', () => {
  assert.equal(assertFormatsCoherent(EXPORT_FORMATS), true)
  assert.equal(assertGroupsCoherent(EXPORT_FORMATS), true)
  assert.equal(assertTemplatesCoherent(EXPORT_TEMPLATES, EXPORT_FORMATS), true)
  const html = EXPORT_FORMATS.find((f) => f.id === 'book-html')
  assert.deepEqual([html.variantOf, html.option, html.action, html.pro, html.live], ['book', 'HTML', 'Export HTML', true, true])
  const slidesHtml = EXPORT_FORMATS.find((f) => f.id === 'guidelines-html')
  assert.deepEqual([slidesHtml.variantOf, slidesHtml.option, slidesHtml.pro, slidesHtml.live, slidesHtml.logo], ['guidelines', 'HTML', true, true, true])
  assert.equal(EXPORT_FORMATS.find((f) => f.id === 'guidelines').option, 'PDF')
  assert.equal(isGroupPro('book'), true)
  assert.equal(isGroupPro('guidelines'), true)
})

test('the new files are not new documents: the plan lines count the book, the guidelines, the bundle, one row for each colour-format group and one for the semantic sheet', () => {
  assert.deepEqual(proOnlyFormats().map((f) => f.id), ['book', 'guidelines', 'tailwind-v3', 'ios-swift', 'semantic-sheet', 'app-bundle'])
  assert.ok(!documentFormats().some((f) => f.id === 'book-html' || f.id === 'guidelines-html' || f.id === 'semantic-sheet-pdf'))
})

test('the app-ready bundle is a live Pro row of its own, with a download name and a place in the dialog', () => {
  const row = EXPORT_FORMATS.find((f) => f.id === 'app-bundle')
  assert.ok(row, 'the app-bundle row is gone')
  assert.deepEqual([row.live, row.pro, row.group, row.variantOf], [true, true, 'apps', undefined])
  assert.ok(proOnlyFormats().some((f) => f.id === 'app-bundle'))
  assert.equal(isGroupPro('apps'), true)
  assert.deepEqual(groupFormats('apps').map((f) => f.id), ['app-bundle'])
  assert.equal(hasFormatFile('app-bundle'), true)
  assert.equal(formatFileName('Lumen', 'app-bundle'), 'lumen-app-ready.zip')
  assert.equal(formatFileName('', 'app-bundle'), 'untitled-app-ready.zip')
  const home = exportLocation('app-bundle')
  assert.deepEqual([home.type.id, home.category.id, home.category.pro, home.category.preview], ['ui', 'apps', true, 'bundle'])
  // The Soon row for the icon and swatch bundle is a different thing and stays unbuilt.
  assert.ok(unbuiltFormats().some((f) => f.id === 'assets'))
})

// ── Presets and the last pick ───────────────────────────────────────────────

test('the default preset is the guidelines, free in the free kit, and resolves to itself', () => {
  const guidelines = { type: 'branding', category: 'slides', file: 'guidelines' }
  assert.deepEqual(DEFAULT_PRESET, guidelines)
  assert.deepEqual(resolvePreset(DEFAULT_PRESET), guidelines)
  assert.deepEqual(resolvePreset(), guidelines)
  assert.deepEqual(resolvePreset(null), guidelines)
  assert.deepEqual(resolvePreset('css'), guidelines)
  assert.equal(pickIsFree(DEFAULT_PRESET, undefined, KIT), true, 'the default export is free once a kit is free')
  assert.equal(pickIsFree(DEFAULT_PRESET, undefined, null), false, 'no kit is free: the guidelines open on a locked theme')
  assert.equal(FREE_KIT, '45-uil4b', 'Toolbook is the free kit by default')
  assert.equal(pickIsFree(DEFAULT_PRESET), true, 'by default the guidelines open on the free kit, Toolbook')
  assert.deepEqual(startFor(false, DEFAULT_PRESET, undefined, KIT).pick, DEFAULT_PRESET)
  assert.deepEqual(startFor(false, DEFAULT_PRESET, undefined, null).pick, FREE_START, 'the fallback is the free start')
})

test('a preset falls back safely, part by part', () => {
  // The Tint tool's row names the type and the file only.
  assert.deepEqual(resolvePreset({ type: 'code', file: 'css' }), { type: 'code', category: 'tokens', file: 'css' })
  assert.deepEqual(resolvePreset({ type: 'code' }), { type: 'code', category: 'tokens', file: 'css' })
  // A type alone opens on its first category and its first file.
  assert.deepEqual(resolvePreset({ type: 'branding' }), { type: 'branding', category: 'slides', file: 'guidelines' })
  // A missing category is the one that holds the file.
  assert.deepEqual(resolvePreset({ type: 'branding', file: 'guidelines-html' }), { type: 'branding', category: 'slides', file: 'guidelines-html' })
  assert.deepEqual(resolvePreset({ file: 'json' }), { type: 'code', category: 'tokens', file: 'json' })
  assert.deepEqual(resolvePreset({ file: 'contrast' }), { type: 'code', category: 'contrast', file: 'contrast' })
  // A file the category lacks is its first file.
  assert.deepEqual(resolvePreset({ type: 'branding', category: 'slides', file: 'png' }), { type: 'branding', category: 'slides', file: 'guidelines' })
  assert.deepEqual(resolvePreset({ type: 'image', category: 'guide-image', file: 'jpeg' }), { type: 'image', category: 'guide-image', file: 'jpeg' })
  // Unknown ids fall to the default.
  assert.deepEqual(resolvePreset({ type: 'nope', category: 'nope', file: 'nope' }), { type: 'branding', category: 'slides', file: 'guidelines' })
  assert.deepEqual(resolvePreset({ type: 'ui', category: 'slides', file: 'css' }), { type: 'ui', category: 'kit', file: 'kit' })
})

test('an id from the earlier rail (brand, kit, apps) follows its file to where it lives now', () => {
  assert.deepEqual(resolvePreset({ type: 'brand', category: 'book', file: 'book' }), { type: 'branding', category: 'book', file: 'book' })
  assert.deepEqual(resolvePreset({ type: 'brand', category: 'slides', file: 'guidelines-html' }), { type: 'branding', category: 'slides', file: 'guidelines-html' })
  assert.deepEqual(resolvePreset({ type: 'brand', category: 'guide', file: 'html' }), { type: 'branding', category: 'guide', file: 'html' })
  // The style guide's pictures moved to the Image rail.
  assert.deepEqual(resolvePreset({ type: 'brand', category: 'guide', file: 'png' }), { type: 'image', category: 'guide-image', file: 'png' })
  assert.deepEqual(resolvePreset({ type: 'brand', category: 'book', file: 'book-png' }), { type: 'image', category: 'book-pages', file: 'book-png' })
  assert.deepEqual(resolvePreset({ type: 'kit', category: 'kit', file: 'kit' }), { type: 'ui', category: 'kit', file: 'kit' })
  assert.deepEqual(resolvePreset({ type: 'apps', category: 'apps', file: 'app-bundle' }), { type: 'ui', category: 'apps', file: 'app-bundle' })
  assert.deepEqual(resolvePreset({ type: 'code', category: 'code', file: 'contrast-json' }), { type: 'code', category: 'contrast', file: 'contrast-json' })
  // An earlier type with no file opens on the type that replaced it.
  assert.deepEqual(resolvePreset({ type: 'brand' }), { type: 'branding', category: 'slides', file: 'guidelines' })
  assert.deepEqual(resolvePreset({ type: 'apps' }), { type: 'ui', category: 'kit', file: 'kit' })
  // A stored pick from the earlier rail reads back migrated.
  const storage = memory()
  storage.setItem(LAST_PICK_KEY, JSON.stringify({ type: 'brand', category: 'book', file: 'book-html' }))
  assert.deepEqual(readLastPick({ storage }), { type: 'branding', category: 'book', file: 'book-html' })
})

test('every file resolves to its own category', () => {
  for (const c of allCategories) {
    for (const file of c.files) {
      const home = exportLocation(file)
      assert.equal(home.category.id, c.id)
      assert.deepEqual(resolvePreset({ file }), { type: home.type.id, category: c.id, file })
    }
  }
  assert.equal(exportLocation('assets'), null)
})

test('the last pick is kept for the session, resolved, and an unreadable store reads as none', () => {
  const storage = memory()
  assert.equal(readLastPick({ storage }), null)
  assert.equal(storeLastPick({ type: 'code', category: 'tokens', file: 'json' }, { storage }), true)
  assert.equal(storage.getItem(LAST_PICK_KEY).includes('json'), true)
  assert.deepEqual(readLastPick({ storage }), { type: 'code', category: 'tokens', file: 'json' })
  // A stored pick is made safe on the way in and on the way out.
  storeLastPick({ type: 'branding', category: 'slides', file: 'book' }, { storage })
  assert.deepEqual(readLastPick({ storage }), { type: 'branding', category: 'slides', file: 'guidelines' })
  storage.setItem(LAST_PICK_KEY, JSON.stringify({ type: 'branding', category: 'guide', file: 'removed-format' }))
  assert.deepEqual(readLastPick({ storage }), { type: 'branding', category: 'guide', file: 'html' })
  storage.setItem(LAST_PICK_KEY, '{not json')
  assert.equal(readLastPick({ storage }), null)
  storage.setItem(LAST_PICK_KEY, 'null')
  assert.equal(readLastPick({ storage }), null)
  const blocked = { getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } }
  assert.equal(storeLastPick(DEFAULT_PRESET, { storage: blocked }), false)
  assert.equal(readLastPick({ storage: blocked }), null)
  assert.equal(LAST_PICK_KEY, 'uil4b.exportV3.last')
})

test('the theme is kept with the pick, read back only for the file it was chosen for, and dropped when it does not fit', () => {
  const storage = memory()
  assert.equal(readLastTheme('kit', { storage }), null)
  storeLastPick({ type: 'branding', category: 'slides', file: 'guidelines' }, { storage, theme: KIT })
  assert.equal(readLastTheme('guidelines', { storage }), KIT)
  // The pick itself still reads as a plain three-key preset.
  assert.deepEqual(readLastPick({ storage }), { type: 'branding', category: 'slides', file: 'guidelines' })
  // Another file does not inherit it; neither does a theme that is not one.
  assert.equal(readLastTheme('kit', { storage }), null)
  storeLastPick({ type: 'branding', category: 'slides', file: 'guidelines' }, { storage, theme: 'not-a-theme' })
  assert.equal(readLastTheme('guidelines', { storage }), null)
  // A pick stored with no theme clears the old one.
  storeLastPick({ type: 'branding', category: 'slides', file: 'guidelines' }, { storage })
  assert.equal(readLastTheme('guidelines', { storage }), null)
  assert.equal(readLastTheme('guidelines', { storage: { getItem() { throw new Error('denied') } } }), null)
})

test('a free account starts on a free pick: the guidelines in the free kit, never a Pro file or a Pro theme', () => {
  assert.deepEqual({ ...FREE_START }, { type: 'branding', category: 'slides', file: 'guidelines' })
  assert.equal(pickIsFree(FREE_START, undefined, KIT), true)
  assert.equal(pickIsFree(FREE_START, KIT, KIT), true)
  assert.equal(pickIsFree(FREE_START, '38-foundry', KIT), false, 'every other kit is locked beside the free kit')
  assert.equal(pickIsFree(FREE_START, '43-daybook', KIT), false)
  assert.equal(pickIsFree(FREE_START, KIT, null), false, 'with no free kit, a kit is locked')
  assert.equal(pickIsFree(FREE_START, '01-presentation'), true, 'an older theme is not offered for the guidelines, so the pick reads as the default kit (the free kit)')
  assert.equal(pickIsFree({ type: 'branding', category: 'book', file: 'book' }, undefined, KIT), false)
  assert.equal(pickIsFree({ type: 'ui', category: 'apps', file: 'app-bundle' }, undefined, KIT), false)
  assert.equal(pickIsFree({ type: 'ui', category: 'kit', file: 'kit' }, '04-standards'), true)
  assert.equal(pickIsFree({ type: 'ui', category: 'kit', file: 'kit' }, '01-presentation'), false)
  assert.equal(pickIsFree({ type: 'code', category: 'tokens', file: 'json' }), true)

  // A Pro account keeps whatever it picked, theme included.
  const book = { type: 'branding', category: 'book', file: 'book' }
  assert.deepEqual(startFor(true, book, undefined, KIT), { pick: book, theme: undefined })
  assert.deepEqual(startFor(true, FREE_START, '01-presentation', KIT), { pick: FREE_START, theme: undefined })
  assert.deepEqual(startFor(true, FREE_START, '38-foundry', KIT), { pick: FREE_START, theme: '38-foundry' })
  // Anyone else keeps a free pick and falls back to the free start for a Pro one or a locked kit.
  assert.deepEqual(startFor(false, FREE_START, KIT, KIT), { pick: FREE_START, theme: KIT })
  assert.deepEqual(startFor(false, FREE_START, '38-foundry', KIT), { pick: FREE_START, theme: undefined })
  assert.deepEqual(startFor(false, FREE_START, '01-presentation', KIT), { pick: FREE_START, theme: undefined })
  assert.deepEqual(startFor(false, book, undefined, KIT), { pick: FREE_START, theme: undefined })
  assert.deepEqual(startFor(false, undefined, undefined, KIT), { pick: FREE_START, theme: undefined })
  assert.notEqual(startFor(false, book, undefined, KIT).pick, FREE_START, 'the start is a copy, not the frozen constant')
})

test('with a free kit set, Free opens on the guidelines in that kit and never on a locked kit; Pro and the no-kit fallback are unchanged', () => {
  // Free: the kit itself, whatever the pick or the saved theme pointed at.
  assert.equal(defaultThemeId(false, 'guidelines', KIT), KIT)
  assert.equal(defaultThemeId(false, 'guidelines-html', KIT), KIT)
  assert.equal(defaultThemeId(false, 'guidelines', '43-daybook'), '43-daybook', 'it follows the kit it is given, not a fixed one')
  assert.equal(pickIsFree(FREE_START, defaultThemeId(false, FREE_START.file, KIT), KIT), true)
  const start = startFor(false, { type: 'branding', category: 'book', file: 'book' }, undefined, KIT)
  assert.deepEqual(start.pick, FREE_START)
  assert.equal(start.theme ?? defaultThemeId(false, start.pick.file, KIT), KIT)
  assert.equal(startFor(false, FREE_START, '38-foundry', KIT).theme ?? defaultThemeId(false, FREE_START.file, KIT), KIT, 'a locked kit is never the start')
  assert.equal(freeWayOut({ type: 'branding', category: 'book', file: 'book' }, undefined, KIT).theme, KIT)
  assert.equal(freeWayOut(FREE_START, '38-foundry', KIT).theme, KIT)
  // Pro: the first theme that can draw the file, whatever the free kit is.
  assert.equal(defaultThemeId(true, 'guidelines', KIT), defaultThemeId(true, 'guidelines', null))
  assert.notEqual(defaultThemeId(true, 'guidelines', KIT), KIT)
  // No free kit: Free keeps the first theme that can draw the file (it opens locked and shows the Pro prompt).
  assert.equal(defaultThemeId(false, 'guidelines', null), defaultThemeId(true, 'guidelines', null))
  assert.equal(defaultThemeId(false, 'guidelines'), defaultThemeId(false, 'guidelines', FREE_KIT), 'the default is FREE_KIT')
})

test('a Pro pick has a one-click free way out, and a free pick needs none', () => {
  assert.equal(freeWayOut(FREE_START, undefined, KIT), null)
  assert.equal(freeWayOut(FREE_START, KIT, KIT), null)
  assert.equal(freeWayOut({ type: 'code', category: 'tokens', file: 'css' }, undefined, KIT), null)
  // The same file in a theme it is free in: the guidelines in the free kit.
  const slides = freeWayOut(FREE_START, '38-foundry', KIT)
  assert.equal(slides.pick.file, 'guidelines')
  assert.equal(slides.theme, KIT)
  assert.equal(pickIsFree(slides.pick, slides.theme, KIT), true)
  assert.equal(freeWayOut(FREE_START, '38-foundry', KIT).theme, KIT, 'a locked kit points at the free kit')
  const kit = freeWayOut({ type: 'ui', category: 'kit', file: 'kit' }, '01-presentation', KIT)
  assert.deepEqual([kit.pick.file, kit.theme], ['kit', '04-standards'])
  // A file that is Pro in every theme falls back to the free start.
  for (const pick of [{ type: 'branding', category: 'book', file: 'book' }, { type: 'ui', category: 'apps', file: 'app-bundle' }, { type: 'image', category: 'book-pages', file: 'book-png' }]) {
    const out = freeWayOut(pick, undefined, KIT)
    assert.deepEqual(out.pick, { ...FREE_START }, pick.file)
    assert.equal(out.theme, KIT, pick.file)
    assert.equal(pickIsFree(out.pick, out.theme, KIT), true, pick.file)
  }
})

test('with no free kit, the guidelines are free nowhere, so the way out of a Pro pick is the free UI kit', () => {
  const out = freeWayOut(FREE_START, '38-foundry', null)
  assert.deepEqual([out.pick.file, out.theme], ['kit', '04-standards'])
  assert.equal(pickIsFree(out.pick, out.theme, null), true)
  const fromBook = freeWayOut({ type: 'branding', category: 'book', file: 'book' }, undefined, null)
  assert.deepEqual([fromBook.pick.file, fromBook.theme], ['kit', '04-standards'])
})

test('whatever the file and the theme, the free way out is free and says where it goes', () => {
  const files = EXPORT_TYPES.flatMap((t) => t.categories.flatMap((c) => c.files.map((file) => ({ type: t.id, category: c.id, file }))))
  for (const pick of files) {
    for (const theme of [undefined, '01-presentation', '04-standards', '25-label', '27-swissfield']) {
      for (const freeKit of [KIT, null]) {
        const out = freeWayOut(pick, theme, freeKit)
        if (!out) {
          assert.equal(pickIsFree(pick, theme, freeKit), true, `${pick.file} in ${theme} (kit ${freeKit})`)
          continue
        }
        assert.equal(pickIsFree(pick, theme, freeKit), false, `${pick.file} in ${theme} (kit ${freeKit})`)
        assert.equal(pickIsFree(out.pick, out.theme, freeKit), true, `${pick.file} in ${theme} (kit ${freeKit}): the way out is not free`)
        assert.match(out.label, /^Export the .+ instead$/, pick.file)
      }
    }
  }
})

// The brand book has no free template, so its way out is the guidelines in the theme a Free account opens them on: named from that
// default, never typed here, so a new default carries into the label.
test('the brand book way-out names the guidelines kit a Free account opens on', () => {
  const free = defaultThemeId(false, 'guidelines', KIT)
  assert.equal(free, KIT)
  const out = freeWayOut({ type: 'branding', category: 'book', file: 'book' }, undefined, KIT)
  assert.equal(out.theme, free)
  assert.equal(out.label, `Export the ${pickerTheme(free).name} guidelines instead`)
  assert.equal(pickIsFree(out.pick, out.theme, KIT), true)
})

test('the way-out label names the file it exports', () => {
  assert.equal(freeWayOut(FREE_START, '38-foundry', KIT).label, 'Export the Fieldwork guidelines instead')
  assert.equal(freeWayOut({ type: 'ui', category: 'kit', file: 'kit' }, '01-presentation', KIT).label, 'Export the Standards UI kit instead')
  assert.equal(freeWayOut({ type: 'branding', category: 'book', file: 'book' }, undefined, KIT).label, 'Export the Fieldwork guidelines instead')
  assert.equal(freeWayOut(FREE_START, '01-presentation', null).label, 'Export the Standards UI kit instead', 'no free kit: the free UI kit')
})

test('the busy label names the file and the step it is on', () => {
  assert.equal(busyLabel('kit', 'building'), 'Building your UI kit…')
  assert.equal(busyLabel('book-html', 'document'), 'Preparing your brand book…')
  assert.equal(busyLabel('guidelines', 'pages'), 'Drawing your guidelines…')
  assert.equal(busyLabel('css', 'fonts'), 'Embedding fonts…')
  assert.equal(busyLabel('not-a-file', 'building'), 'Building your file…')
  for (const { files } of EXPORT_TYPES.flatMap((t) => t.categories)) {
    for (const file of files) assert.ok(BUSY_NOUN[file], `${file} has a busy noun`)
  }
})

// ── The way to Pro ──────────────────────────────────────────────────────────

test('a Pro pick from a signed-in account with a saved project goes to the trial checkout, with the pick', () => {
  const t = resolveUpgradeTarget({ formatId: 'book-png', projectId: 'p1', signedIn: true })
  assert.equal(t.to, GALLERY_CHECKOUT)
  assert.equal(t.to, '/checkout?plan=yearly&from=kit-gallery')
  assert.equal(t.checkout, true)
  assert.deepEqual(t.pick, { design: 'book', format: 'png' })
})

test('anyone else goes to /plans: signed out, or no saved project', () => {
  for (const args of [
    { formatId: 'book', projectId: 'p1', signedIn: false },
    { formatId: 'book', projectId: undefined, signedIn: true },
    { formatId: 'guidelines-html', projectId: '', signedIn: true },
    { formatId: 'guidelines', projectId: null, signedIn: false },
  ]) {
    const t = resolveUpgradeTarget(args)
    assert.deepEqual(t, { to: '/plans', checkout: false, pick: null }, JSON.stringify(args))
  }
})

test('a free file has no upgrade pick, so it can never be sent to checkout', () => {
  for (const id of ['kit', 'html', 'md', 'png', 'jpeg', 'css', 'json', 'tailwind', 'contrast', 'contrast-json']) {
    assert.equal(galleryPick(id), null, id)
    assert.equal(resolveUpgradeTarget({ formatId: id, projectId: 'p1', signedIn: true }).to, '/plans')
  }
})

test('the app-ready bundle has no gallery pick, so a free account on it goes to /plans, even with a saved project', () => {
  assert.equal(galleryPick('app-bundle'), null)
  assert.deepEqual(resolveUpgradeTarget({ formatId: 'app-bundle', projectId: 'p1', signedIn: true }), { to: '/plans', checkout: false, pick: null })
})

test('every gallery Pro file is a pick the gallery stores and reads back, and the way back reopens it', () => {
  // The Pro code files and the semantic sheet have no gallery pick: their way out is the free CSS tokens and the free style guide image (below).
  const pro = EXPORT_FORMATS.filter((f) => f.live && f.pro && f.id !== 'app-bundle' && f.id !== 'guidelines-png' && !isCodeFile(f.id) && !SEMANTIC_SHEET.includes(f.id)).map((f) => f.id)
  assert.deepEqual([...pro].sort(), ['book', 'book-html', 'book-png', 'guidelines', 'guidelines-html'])
  const seen = new Set()
  for (const id of pro) {
    const pick = galleryPick(id)
    assert.ok(pick, `${id} has no gallery pick`)
    // Survives normalisePick (so it survives the trip to checkout) and has its own label.
    assert.deepEqual(normalisePick(pick), pick, `${id} is not a pick the gallery keeps`)
    assert.ok(GALLERY_FORMATS[pick.format], `${id} has no gallery format ${pick.format}`)
    assert.ok(GALLERY_DESIGNS.find((d) => d.id === pick.design).formats.includes(pick.format))
    // Two files never share a pick, or the way back would reopen the wrong one.
    const key = `${pick.design}/${pick.format}`
    assert.ok(!seen.has(key), `${id} shares the pick ${key}`)
    seen.add(key)
    assert.deepEqual(presetFromGalleryPick(pick), resolvePreset({ file: id }))
  }
  assert.deepEqual(presetFromGalleryPick({ design: 'kit', format: 'html' }), { type: 'ui', category: 'kit', file: 'kit' })
  assert.deepEqual(presetFromGalleryPick({ design: 'nope' }), { type: 'branding', category: 'book', file: 'book' })
})

test('the semantic sheet has no gallery pick, so a free account on it goes to /plans, and its way out is the free style guide image', () => {
  for (const id of SEMANTIC_SHEET) {
    assert.equal(galleryPick(id), null, id)
    assert.deepEqual(resolveUpgradeTarget({ formatId: id, projectId: 'p1', signedIn: true }), { to: '/plans', checkout: false, pick: null }, id)
    const out = freeWayOut(resolvePreset({ file: id }))
    assert.deepEqual([out.pick.type, out.pick.category, out.pick.file, out.label], ['image', 'guide-image', 'png', 'Export the free style guide image instead'], id)
  }
  // CONTROL: the free style guide image is already free, so it has no way out to offer.
  assert.equal(freeWayOut(resolvePreset({ file: 'png' })), null)
})

test('the gallery offers the book as PNG pages', () => {
  assert.deepEqual(GALLERY_DESIGNS.find((d) => d.id === 'book').formats, ['pdf', 'html', 'png'])
  assert.deepEqual(GALLERY_DESIGNS.find((d) => d.id === 'guidelines').formats, ['pdf', 'html'])
  assert.equal(GALLERY_FORMATS.png.label, 'PNG pages')
})

// ── Offline ─────────────────────────────────────────────────────────────────

test('offline: the book, the slides, the kit, the Pro code files and the semantic sheet need the network; the free tokens do not', () => {
  for (const id of ['book', 'book-png', 'book-html', 'guidelines', 'guidelines-html', 'guidelines-png', 'kit']) assert.equal(needsNetwork(id), true, id)
  for (const id of ['html', 'md', 'png', 'jpeg', 'css', 'json', 'tailwind', 'contrast', 'contrast-json', 'app-bundle']) assert.equal(needsNetwork(id), false, id)
  for (const id of ['style-guide', 'style-guide-html', 'style-guide-md']) assert.equal(needsNetwork(id), true, id)
  // The Pro code files and the semantic sheet are built on the server, so they need it too.
  for (const id of ['tailwind-v3', 'scss', 'tokens-studio', 'ios-swift', 'android-xml', 'android-compose', 'semantic-sheet', 'semantic-sheet-pdf']) assert.equal(needsNetwork(id), true, id)
})

// ── The runner's source ─────────────────────────────────────────────────────
// The hook needs React and the app's contexts, so it is read, not run: the order of
// the gates and the shape of the two new branches are what a change could silently break.

const runner = fs.readFileSync(path.join(process.cwd(), 'src/hooks/useExportRunner.js'), 'utf8')

test('the runner keeps the gate order: Pro check, offline, account gate, plan wait, then the build', () => {
  const at = (needle) => {
    const i = runner.indexOf(needle)
    assert.ok(i > 0, `${needle} is missing from useExportRunner.js`)
    return i
  }
  const order = [
    at('if (needsPro && !isPro) return goUpgrade'),
    at('if (needsNetwork(format) && isOffline())'),
    at('await requireExportAccount(reason)'),
    at('await waitForPlan()'),
    at('setBusy(true)'),
  ]
  assert.deepEqual([...order].sort((a, b) => a - b), order)
})

test('the runner moved the gate tables over unchanged, and asks the server for the document, not the variant', () => {
  assert.match(runner, /gate: 'design-system-book-export'/)
  assert.match(runner, /gate: 'brand-guidelines-export'/)
  assert.match(runner, /export const PLAN_WAIT_MS = 8000/)
  assert.match(runner, /export const BUSY_LABEL = \{ fonts: 'Embedding fonts…', building: 'Building the kit…', document: 'Preparing your document…', pages: 'Drawing the pages…' \}/)
  assert.match(runner, /format === 'book-html' \|\| format === 'guidelines-html'/)
  assert.match(runner, /requestExportDocument\(\{ format: documentKey,/)
  assert.match(runner, /template: chosenTemplates\[documentKey\]/)
  // Only the PDF reserves a print window; the HTML is saved as a file.
  assert.match(runner, /reservePrintWindow\(\) : null/)
  assert.match(runner, /\(proDocument && !htmlDocument\) \|\| \(themed && themed\.format === 'pdf' && !guidePng\) \? reservePrintWindow/)
})

test('the runner exports one hook with the contract names, and copy() never runs the account gate', () => {
  assert.match(runner, /export default function useExportRunner\(\)/)
  assert.match(runner, /return \{ run, copy, busy, stage, error, notice, done, reset, upgradeTarget, retryIn, isRefused \}/)
  const copyBody = runner.slice(runner.indexOf('const copy = async'), runner.indexOf('const reset = '))
  assert.ok(copyBody.length > 100)
  assert.doesNotMatch(copyBody, /requireExportAccount|navigate|reportUpgradeGate/)
  assert.match(copyBody, /navigator\.clipboard\.writeText/)
})

// ── The Code files ──────────────────────────────────────────────────────────

const PRO_CODE = ['tailwind-v3', 'scss', 'tokens-studio', 'ios-swift', 'android-xml', 'android-compose']

test('the Code rail lists the eleven Code files, in order, and each is built by codeFiles.js', () => {
  const code = EXPORT_TYPES.find((t) => t.id === 'code').categories.flatMap((c) => [...c.files])
  assert.deepEqual(code, ['css', 'json', 'tailwind', ...PRO_CODE, 'contrast', 'contrast-json'])
  assert.deepEqual(Object.keys(CODE_FILES), code)
  for (const id of code) {
    assert.equal(isCodeFile(id), true, id)
    const f = EXPORT_FORMATS.find((x) => x.id === id)
    assert.equal(f.live && Boolean(f.pro), PRO_CODE.includes(id), `${id} is live and ${PRO_CODE.includes(id) ? 'Pro' : 'free'}`)
    assert.ok(f.desc.length > 20 && !f.desc.includes('—'), `${id} has an honest one-line description`)
  }
  assert.equal(isCodeFile('book'), false)
})

test('Code files are named {slug}.tokens.css, .tokens.json, -tailwind.css, -contrast-pairs.csv and .json', () => {
  assert.deepEqual(
    ['css', 'json', 'tailwind', 'contrast', 'contrast-json'].map((id) => codeFileName(id, 'lumen')),
    ['lumen.tokens.css', 'lumen.tokens.json', 'lumen-tailwind.css', 'lumen-contrast-pairs.csv', 'lumen-contrast-pairs.json'],
  )
})

test('every Code file builds from a design, and only the files with a place for a credit carry one', async () => {
  const design = { palette: { colors: ['#1F4B8E', '#F4F1EA', '#1B2433'] } }
  for (const id of Object.keys(CODE_FILES)) {
    const free = await buildCodeFile(id, design, { projectName: 'Lumen', watermark: true })
    const pro = await buildCodeFile(id, design, { projectName: 'Lumen', watermark: false })
    assert.ok(free.length > 100, id)
    // Tokens Studio is one JSON file with no comment syntax, so like the contrast files it has no place for the line.
    assert.equal(free.includes('Made with UI L4B'), !['tokens-studio', 'contrast', 'contrast-json'].includes(id), `${id}: credit on a free build`)
    assert.equal(pro.includes('Made with UI L4B'), false, `${id}: no credit on a Pro build`)
  }
})

// ── The guidelines as PNG pages ─────────────────────────────────────────────
// Break: remove 'guidelines-png' from the Guidelines category's files in src/config/dialogExport.js (or list it in a second category).
test('the guidelines PNG pages are one more file of the Guidelines tab, drawn from the slides print document', () => {
  const f = EXPORT_FORMATS.find((x) => x.id === 'guidelines-png')
  assert.deepEqual([f.live, f.variantOf, f.option, f.group], [true, 'guidelines', 'PNG', 'guidelines'])
  assert.equal(allCategories.filter((c) => c.files.includes('guidelines-png')).length, 1)
  assert.deepEqual(exportLocation('guidelines-png').category.files, ['guidelines', 'guidelines-html', 'guidelines-png'])
  assert.deepEqual({ ...themedFile('guidelines-png') }, { row: 'slides', format: 'pdf' })
  assert.equal(needsNetwork('guidelines-png'), true)
})
