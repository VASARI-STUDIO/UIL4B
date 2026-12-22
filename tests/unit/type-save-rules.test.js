// Saving a type system from Type Scale or Font Pair: a new project keeps the whole
// screen and reads as set; a project that already exists takes only what was chosen
// or changed, and both tools open on its own values.
//
// BREAK: write `shown` in planTypeOverwrite, or drop the `source.projectId` rule in
// typeHandoff.js, and the overwrite and opening cases fail.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { applyDesignPatch, projectSnapshot } from '../../src/utils/designPatch.js'
import { buildPairDraft, ownFont, ownTypeScale } from '../../src/utils/typeHandoff.js'
import { boardPatch, newProjectPatch, pickFonts, openingPair, openingPicks, planTypeOverwrite, typeChanges } from '../../src/utils/typeSave.js'
import { projectDigest } from '../../src/utils/userHome.js'

const face = (family, weight, category = 'sans-serif') => ({ family, weight, category })
const KIT = { heading: face('Instrument Sans', 600), body: face('Instrument Sans', 400) }
const KIT_SCALE = { base: 15, ratio: 1.618, lineHeight: 1.5, headingSpacing: 0, bodySpacing: 0 }
const make = (heading, body, scale, extra) => ({
  ...structuredClone(DEFAULT_DESIGN), fonts: { heading, body }, typeScale: { ...DEFAULT_DESIGN.typeScale, ...scale }, ...extra,
})
const CHOSEN = { chosen: { palette: true, fonts: true, 'type-scale': true } }

// What each tool has on screen when it opens on a design.
const fontPair = (design, carried) => ({ ...KIT_SCALE, ...ownTypeScale(design), ...openingPair(design, carried, KIT) })
const typeScale = (design) => ({
  ...KIT_SCALE, ...ownTypeScale(design), heading: ownFont(design, 'heading') || KIT.heading, body: ownFont(design, 'body') || KIT.body,
})
const TOOLS = { 'Font Pair': fontPair, 'Type Scale': typeScale }
const open = (project) => ({ ...DEFAULT_DESIGN, ...structuredClone(project.design), source: { projectId: project.id } })
const change = (board, shown, set) => applyDesignPatch(board, boardPatch(board, {
  set, shown, picked: Object.fromEntries(Object.keys(set).map((k) => [k, true])),
}))
const store = (project, board, projects, picks) => {
  const plan = planTypeOverwrite(project, { board, projects, picks })
  if (!plan) return project.design
  return plan.patch ? projectSnapshot(board, { patch: plan.patch }) : plan.design
}
const create = (board, shown) => projectSnapshot(board, { patch: newProjectPatch(shown) })
const isSet = (design) => {
  const done = Object.fromEntries(projectDigest({ design }).parts.map((p) => [p.id, p.done]))
  return done.fonts && done['type-scale']
}
const typeOf = ({ fonts, typeScale: scale }) => ({ ...scale, ...fonts })

const PROJECTS = {
  'Poppins 800/300': make(face('Poppins', 800), face('Poppins', 300), { base: 17, ratio: 1.2 }),
  'the onboarding kit, Inter 700/400 marked chosen': make(face('Inter', 700), face('Inter', 400), { base: 16, ratio: 1.25 }, CHOSEN),
  'the walkthrough kit, Poppins marked chosen': make(face('Poppins', 600), face('Poppins', 400), { base: 16, ratio: 1.25 }, CHOSEN),
  'an older project, Inter 700/400 with 18/1.333': make(face('Inter', 700), face('Inter', 400), { base: 18, ratio: 1.333 }),
  'an older project, Playfair and Lora, 18/1.333, line height 1.7': make(face('Playfair Display', 700, 'serif'), face('Lora', 400, 'serif'), { base: 18, ratio: 1.333, lineHeight: 1.7 }),
  'an older project equal to the blank seed': make(face('Inter', 700), face('Inter', 400), {}),
}
const OTHER = { id: 'other', design: make(face('Sora', 700), face('Karla', 400), { base: 20, ratio: 1.5 }) }

for (const [name, design] of Object.entries(PROJECTS)) {
  for (const [tool, opens] of Object.entries(TOOLS)) {
    test(`${tool} on ${name}: opens on it, keeps it, and a new project copies it`, () => {
      const project = { id: 'p', design }
      const board = open(project)
      const shown = opens(board)
      assert.deepEqual(shown, typeOf(design), 'opens on its own values')

      const over = store(project, board, [project, OTHER])
      assert.deepEqual(typeOf(over), typeOf(design), 'an untouched overwrite keeps every value')
      assert.equal(Boolean(isSet(over)), Boolean(isSet(design)), 'and it is marked as set only if it was')
      assert.equal('source' in over, false)

      assert.deepEqual(store(OTHER, board, [project, OTHER]), OTHER.design, 'nothing changed, so another project is left alone')

      const fresh = create(board, shown)
      assert.deepEqual(typeOf(fresh), typeOf(design))
      assert.equal(isSet(fresh), true)
    })

    test(`${tool} on ${name}: one change is the only change`, () => {
      const project = { id: 'p', design }
      const start = open(project)
      const shown = opens(start)
      for (const set of [{ base: 21 }, { body: face('Karla', 500) }]) {
        const board = change(start, shown, set)
        assert.deepEqual(typeOf(store(project, board, [project, OTHER])), { ...typeOf(design), ...set })
        assert.deepEqual(typeOf(store(OTHER, board, [project, OTHER])), { ...typeOf(OTHER.design), ...set })
      }
    })
  }
}

for (const [tool, opens] of Object.entries(TOOLS)) {
  const blank = structuredClone(DEFAULT_DESIGN)
  const shown = opens(blank)

  test(`${tool}, blank board: a new project saved untouched stores the screen and reads as set`, () => {
    assert.deepEqual(shown, { ...KIT_SCALE, ...KIT })
    const saved = create(blank, shown)
    assert.deepEqual(typeOf(saved), shown)
    assert.equal(isSet(saved), true)
    for (const reopen of Object.values(TOOLS)) assert.deepEqual(reopen(open({ id: 'n', design: saved })), shown)
  })

  for (const set of [{ ratio: 1.25 }, { heading: face('Poppins', 700) }, { heading: face('Inter', 700) }, { body: face('Instrument Sans', 400) }]) {
    test(`${tool}, blank board: after changing only ${JSON.stringify(set)}`, () => {
      const board = change(blank, shown, set)
      assert.deepEqual(opens(board), { ...shown, ...set }, 'comes back as it was left')
      assert.deepEqual(typeOf(create(board, { ...shown, ...set })), { ...shown, ...set }, 'a new project stores the screen')
      for (const design of [...Object.values(PROJECTS), OTHER.design]) {
        assert.deepEqual(typeOf(store({ id: 'x', design }, board, [])), { ...typeOf(design), ...set }, 'an existing one takes the change alone')
      }
    })
  }

  test(`${tool}, blank board: untouched, it changes nothing in an existing project`, () => {
    for (const design of Object.values(PROJECTS)) assert.equal(planTypeOverwrite({ id: 'x', design }, { board: blank, projects: [] }), null)
  })
}

test('overwriting from another board keeps the palette and everything else in the project', () => {
  const design = { ...PROJECTS['Poppins 800/300'], palette: { ...DEFAULT_DESIGN.palette, colors: ['#0F5C5B', '#F2A65A'] }, logo: { src: 'x' } }
  const saved = store({ id: 'x', design }, change(DEFAULT_DESIGN, fontPair(DEFAULT_DESIGN), { heading: face('Sora', 700) }), [])
  assert.deepEqual(saved.palette, design.palette)
  assert.deepEqual(saved.logo, design.logo)
})

test('an Inter pair picked by hand on a blank board opens as saved', () => {
  const inter = { heading: face('Inter', 700), body: face('Inter', 400) }
  const board = change(DEFAULT_DESIGN, fontPair(DEFAULT_DESIGN), inter)
  for (const opens of Object.values(TOOLS)) {
    const { heading, body } = opens(board)
    assert.deepEqual({ heading, body }, inter)
  }
  assert.deepEqual(Object.keys(typeChanges(board, null)), ['heading', 'body'])
})

test('undoing back to the opening pair is not a choice', () => {
  const shown = fontPair(DEFAULT_DESIGN)
  const picked = change(DEFAULT_DESIGN, shown, { heading: face('Poppins', 700) })
  const undone = applyDesignPatch(picked, boardPatch(picked, { set: { heading: KIT.heading }, picked: { heading: false }, shown }))
  assert.equal(planTypeOverwrite(OTHER, { board: undone }), null)
  assert.deepEqual(fontPair(undone), shown)
})

test('a font handed over is a choice; the tool’s own opening value handed over is not', () => {
  const lora = { heading: face('Lora', 700), body: KIT.body, scale: { base: 15, ratio: 1.618 } }
  assert.deepEqual(openingPicks(DEFAULT_DESIGN, buildPairDraft({ ...lora, picked: { heading: true } })), { heading: true })
  assert.deepEqual(openingPicks(DEFAULT_DESIGN, buildPairDraft({ heading: lora.heading })), { heading: true }, 'a draft that names no picks was chosen whole')
  const project = { id: 'p', design: PROJECTS['Poppins 800/300'] }
  const board = open(project)
  assert.deepEqual(openingPicks(board, buildPairDraft({ heading: face('Poppins', 800), body: KIT.body, picked: {} })), {})
  const saved = store(project, board, [project], { heading: face('Lora', 700) })
  assert.equal(saved.fonts.heading.family, 'Lora')
  assert.deepEqual(saved.fonts.body, project.design.fonts.body)
})

test('both tools and the save hook use these rules', () => {
  const read = (file) => readFileSync(new URL(`../../src/${file}`, import.meta.url), 'utf8')
  for (const file of ['pages/TypeScale.jsx', 'pages/FontMatcher.jsx']) {
    assert.match(read(file), /updateDesign\(boardPatch\(/, file)
    assert.doesNotMatch(read(file), /\bset(Fonts|TypeScale)\(/, `${file} writes only through boardPatch`)
  }
  const hook = read('hooks/useSaveTypeSystem.js')
  assert.match(hook, /saveProject\(trimmed, \{ patch: newProjectPatch\(shown\) \}\)/)
  assert.match(hook, /planTypeOverwrite\(project,/)
})

test('saving into the open project marks only the part that was picked, so the other can keep a newer copy', () => {
  const project = { id: 'p', design: make(face('Inter', 700), face('Inter', 400), {}) }
  const board = open(project)
  assert.deepEqual(planTypeOverwrite(project, { board }).patch.chosen, {})
  assert.deepEqual(planTypeOverwrite(project, { board, picks: { base: 20 } }).patch.chosen, { 'type-scale': true })
})

test('a board made before picks were recorded keeps the parts it holds', () => {
  const board = make(face('Inter', 700), face('Inter', 400), { base: 18, ratio: 1.5 })
  const { design } = planTypeOverwrite(OTHER, { board })
  assert.equal(design.typeScale.ratio, 1.5)
  assert.deepEqual(design.fonts, OTHER.design.fonts)
  assert.equal(planTypeOverwrite(OTHER, { board: { ...board, source: { picked: {} } } }), null, 'an emptied record means nothing was picked')
})

test('the first change on a board made before picks were recorded keeps its other choices', () => {
  const board = make(face('Lora', 700, 'serif'), face('Lora', 400, 'serif'), { base: 22 })
  const scaled = change(board, typeScale(board), { base: 23 })
  const { design } = planTypeOverwrite(OTHER, { board: scaled })
  assert.equal(design.fonts.heading.family, 'Lora')
  assert.equal(design.typeScale.base, 23)
  const refonted = applyDesignPatch(board, pickFonts(board, { body: face('Karla', 400) }))
  const again = planTypeOverwrite(OTHER, { board: refonted }).design
  assert.equal(again.fonts.heading.family, 'Lora')
  assert.equal(again.fonts.body.family, 'Karla')
  assert.equal(again.typeScale.base, 22)
  // Undo in the gallery puts the missing record back as it was, not as an empty one.
  const undone = applyDesignPatch(refonted, { fonts: { body: board.fonts.body }, source: { picked: board.source?.picked } })
  assert.equal(planTypeOverwrite(OTHER, { board: undone }).design.fonts.heading.family, 'Lora')
})
