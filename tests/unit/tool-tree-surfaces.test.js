// THE TABLES THAT SIT BESIDE THE AUTHORITATIVE ONE.
//
// CREATE_GROUPS in src/data/toolTree.js owns which tools exist, what they are
// called and where they live. Two more tables live in the SAME FILE and were
// not derived from it:
//
//   HOME_SATELLITES  — eleven rows, each carrying its own copy of a route and a
//                      hue, and three labels that had already drifted from the
//                      tree ("Semantic" for "Semantic Colour", "Contrast" for
//                      "Contrast Checker", "Gradient Generator" for "Gradient").
//   DISCOVER_GROUPS  — two of its eight rows point INTO the Create tree
//                      (/create/font-gallery and /create/icons) and typed the
//                      route out by hand, eighty lines below the table they
//                      copied it from.
//
// Being in the same file made it look safe. It is the same defect the search
// index had: a second hand-kept list of one reality, and the copy is the one
// that goes stale — #332 found the search index offering "Colour Studio" at a
// URL that was not a tool, from a table sitting a few hundred lines from the
// truth.
//
// ── What these assertions do, and what they refuse to do ────────────────────
//
// They never list the tools. Every one derives both sides: the tree is asked
// what exists, the surface is asked what it advertises, and they are compared.
// Two of them go further and read the SOURCE of the two spec tables with
// comments stripped, to assert what those tables may not SAY — because
// "presentation only, it never writes a route down" is a claim, and an
// unchecked claim is just a parallel list with better manners.
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import {
  CREATE_GROUPS,
  CREATE_HOMES_THAT_RENDER,
  DISCOVER_GROUPS,
  HOME_FAMILY_LABEL,
  HOME_SATELLITES,
  HOME_WORKBENCH_TABS,
  categoryDestination,
  createRoutes,
  createTools,
  listedTools,
  NAV_SECTIONS,
  resolveTool,
  isSoonPath,
  soonRedirect,
} from '../../src/data/toolTree.js'
import { LEGACY_REDIRECTS } from '../../src/data/legacyRoutes.js'
import { PAGE_TITLES } from '../../src/data/routeMetaMap.js'
import { arrayBlock, assertStripperWorks, read, stripComments } from './helpers/source-text.js'

const TREE = 'src/data/toolTree.js'
const byId = () => new Map(createTools().map((t) => [t.id, t]))
const retired = () => new Set(LEGACY_REDIRECTS.map(([from]) => from))
const renderable = () => new Set([...createRoutes(), ...Object.keys(PAGE_TITLES)])
/** Create category homes that only bounce — CreateTool.jsx redirects them. */
const bouncingHomes = () =>
  CREATE_GROUPS.map((g) => g.home).filter((h) => !CREATE_HOMES_THAT_RENDER.includes(h))

test('the comment stripper works, so the two source reads below can be trusted', () => {
  assertStripperWorks(assert)
  // And on the real file, with tokens that appear on ONE side only.
  const block = arrayBlock(TREE, 'HOME_SATELLITE_SPEC')
  assert.ok(block.includes("id: 'palette'"), 'stripping ate the spec own code')
  assert.ok(!block.includes('presentation'),
    'a comment survived stripping — the route assertions below would read prose as data')
})

// ── HOME_SATELLITES ─────────────────────────────────────────────────────────

test('THE ONE THAT MATTERS: every satellite is a real live tool, at the tree own route', () => {
  const tools = byId()
  assert.ok(HOME_SATELLITES.length >= 10,
    `only ${HOME_SATELLITES.length} satellites — the derivation dropped rows silently`)
  for (const sat of HOME_SATELLITES) {
    const tool = tools.get(sat.id)
    assert.ok(tool, `the homepage advertises "${sat.id}", which is not a tool in CREATE_GROUPS`)
    assert.equal(sat.route, tool.route, `${sat.id} is advertised at the wrong route`)
    assert.equal(sat.soon, undefined, 'a satellite must not carry its own soon flag')
    assert.ok(!tool.soon, `${sat.id} is still in the workshop and must not be on the homepage`)
    const group = CREATE_GROUPS.find((g) => g.id === tool.group)
    assert.equal(sat.hue, group.hue, `${sat.id} paints a hue its own category does not use`)
  }
})

test('the satellite spec cannot write a route or a hue down', () => {
  // The claim in the header comment above HOME_SATELLITE_SPEC, checked. A spec
  // that could name a route could point the homepage at a URL the router does
  // not have — which is exactly what the search index used to do.
  const block = arrayBlock(TREE, 'HOME_SATELLITE_SPEC')
  assert.ok(!block.includes('route:'), 'HOME_SATELLITE_SPEC declares a route again')
  assert.ok(!block.includes('hue:'), 'HOME_SATELLITE_SPEC declares a hue again')
  assert.ok(!block.includes('/create/'), 'HOME_SATELLITE_SPEC names a /create/ URL again')
})

test('every satellite resolves into a workbench mode that exists', () => {
  // `family` drives the accessible description Home.jsx attaches to each tool
  // link. An unknown family is not an error at runtime — HOME_FAMILY_LABEL
  // simply returns undefined and the description silently disappears, which is
  // the kind of failure only a test finds.
  const tabs = new Set(HOME_WORKBENCH_TABS.map((t) => t.id))
  assert.ok(tabs.size >= 4, 'the workbench has lost its tabs — this would pass vacuously')
  for (const sat of HOME_SATELLITES) {
    assert.ok(tabs.has(sat.family),
      `${sat.id} resolves into "${sat.family}", which is not a workbench mode`)
    assert.ok(HOME_FAMILY_LABEL[sat.family], `${sat.family} has no label for the hint`)
  }
})

test('a satellite label override is only kept while it says something different', () => {
  // Three overrides are deliberate: the chips are small, so Semantic Colour is
  // "Semantic" and Contrast Checker is "Contrast". An override that has become
  // identical to the tree label is a plain copy waiting to go stale, which is
  // what the other eight rows used to be.
  const tools = byId()
  const overrides = HOME_SATELLITES.filter((s) => s.label !== tools.get(s.id).label)
  assert.ok(overrides.length >= 1 && overrides.length <= 5,
    `${overrides.length} satellite labels differ from the tree — the hero is renaming the product`)
  const block = arrayBlock(TREE, 'HOME_SATELLITE_SPEC')
  const declared = [...block.matchAll(/label: '([^']+)'/g)].map((m) => m[1])
  assert.deepEqual(declared.sort(), overrides.map((s) => s.label).sort(),
    'a declared label now matches the tree label — delete the override, do not keep a copy')
})

// ── DISCOVER_GROUPS ─────────────────────────────────────────────────────────

test('no Discover row sends a visitor through a bounce or a 301', () => {
  // The defect class #332 fixed in the search index, checked on the other
  // surface that links into the Create tree. A row pointing at a retired URL
  // 301s; one pointing at a live category home is redirected by CreateTool.jsx
  // to that group first tool. Both are a click spent arriving somewhere else.
  const dead = retired()
  const bounces = bouncingHomes()
  assert.ok(dead.size >= 5 && bounces.length >= 4, 'the guards look empty — this would pass vacuously')
  for (const row of DISCOVER_GROUPS) {
    assert.ok(!dead.has(row.route),
      `Discover row "${row.label}" points at ${row.route}, which is a retired URL`)
    assert.ok(!bounces.includes(row.route),
      `Discover row "${row.label}" points at ${row.route}, a category home that only redirects`)
  }
})

test('every Discover destination is a route the app can render', () => {
  const known = renderable()
  assert.ok(DISCOVER_GROUPS.length >= 6, `only ${DISCOVER_GROUPS.length} Discover rows`)
  for (const row of DISCOVER_GROUPS) {
    assert.ok(row.route, `Discover row "${row.label}" has no destination at all`)
    assert.ok(known.has(row.route),
      `"${row.label}" points at ${row.route}, which is neither a Create route nor in routeMetaMap`)
  }
})

test('a Discover row into the Create tree takes the tree route AND the tree soon flag', () => {
  // The additive direction. Both rows that point into Create name a tool id
  // now, so the day a tool goes back into the workshop its Discover card dims
  // on the same edit — before this, `soon: false` was typed here and the tree
  // was the only thing that knew otherwise.
  const tools = createTools()
  const intoCreate = DISCOVER_GROUPS.filter((row) => row.route.startsWith('/create/'))
  assert.ok(intoCreate.length >= 2,
    `${intoCreate.length} Discover rows point into Create — the derivation lost one`)
  for (const row of intoCreate) {
    const tool = tools.find((t) => t.route === row.route)
    assert.ok(tool, `"${row.label}" points at ${row.route}, which is not a tool route`)
    assert.equal(row.soon, tool.soon,
      `"${row.label}" is listed as ${row.soon ? 'soon' : 'live'} and the tree disagrees`)
  }
})

test('the Discover spec writes no /create/ route down', () => {
  // The counterpart to the satellite assertion. The surfaces the Create tree
  // does NOT own still declare their own route — nothing else declares them —
  // but a /create/ URL has an owner, and this is what stops a second copy of
  // one reappearing here.
  const block = arrayBlock(TREE, 'DISCOVER_SPEC')
  assert.ok(block.includes("id: 'palette-library'"), 'stripping ate the spec own code')
  assert.ok(!block.includes('/create/'),
    'DISCOVER_SPEC types a /create/ route again — name the tool id and let the tree answer')
  assert.match(block, /tool: '/, 'no Discover row names a tool id any more')
})

// ── Links into the Create tree from outside it ──────────────────────────────


test('categoryDestination restates CreateTool own rule, and never returns a bounce', () => {
  // The rule lives in CreateTool.jsx as a redirect branch inside a .jsx module
  // Node cannot import, so it is read as source — the same treatment
  // prerender-routes.test.js gives it, and for the same reason: several
  // surfaces were each guessing at it, and one guessed wrong.
  const createTool = stripComments(read('src/pages/CreateTool.jsx'))
  assert.match(createTool, /if \(isHome && !group\.soon && !homeIsLive && firstTool/,
    'CreateTool.jsx redirect branch has changed shape — categoryDestination may now be lying')

  const bounces = bouncingHomes()
  assert.ok(bounces.length >= 4, `only ${bounces.length} redirect-only homes — this would pass vacuously`)
  for (const group of CREATE_GROUPS) {
    const to = categoryDestination(group)
    assert.equal(to, categoryDestination(group.id), 'the id and object forms disagree')
    if (group.soon) {
      assert.equal(to, group.home,
        `${group.id} is Soon — its home renders the workshop state and IS the destination`)
      continue
    }
    assert.ok(!bounces.includes(to),
      `categoryDestination(${group.id}) returns ${to}, which only redirects`)
    if (CREATE_HOMES_THAT_RENDER.includes(group.home)) {
      assert.equal(to, group.home, `${group.id} home is a real page and should stay the destination`)
    } else {
      assert.equal(to, group.tools[0].route,
        `${group.id} home only redirects, so the link should go straight to its first tool`)
    }
  }
  assert.throws(() => categoryDestination('not-a-group'), /not a Create group/)
})

// A footer row spread in as `...(TOOL_VOTES_ON ? [ ... ] : [])` exists only while
// the roadmap-voting flag is on. The gated rows are split from the always-there
// ones so the always-there ones keep every check they had.
const GATE = /\.\.\.\(TOOL_VOTES_ON\s*\?\s*\[([\s\S]*?)\]\s*:\s*\[\]\)/g
function footerPaths(file) {
  const src = stripComments(read(file))
  const literals = (text) => [...new Set([...text.matchAll(/(['"])(\/[a-z0-9\-/]*)\1/g)].map((m) => m[2]))]
  const gated = literals([...src.matchAll(GATE)].map((m) => m[1]).join('\n'))
  return { always: literals(src.replace(GATE, '')), gated, src }
}
/** What the app shell can render (routeMetaGated adds the flagged pages), with the flag forced on or off; it is read when the module loads. */
function renderableWithFlag(on) {
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const { createRoutes } = await import('./src/data/toolTree.js')
    const { PAGE_TITLES } = await import('./src/data/routeMetaGated.js')
    process.stdout.write(JSON.stringify([...createRoutes(), ...Object.keys(PAGE_TITLES)]))`],
  { cwd: process.cwd(), env: { ...process.env, VITE_FORCE_TOOL_VOTES: on ? '1' : '0' }, encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr)
  return new Set(JSON.parse(run.stdout))
}

test('THE FOOTER ONE: no footer link sends a visitor through a bounce or a 301', () => {
  // The defect: "Imagery" pointed at /create/imagery, a category home with no
  // screen of its own, so the click was spent arriving at /create/file-converter
  // anyway. The comment on the row ABOVE it explained that exact hazard.
  const dead = retired()
  const bounces = bouncingHomes()
  const known = renderable()
  const { always: paths } = footerPaths('src/components/spectrum/SpectrumFooter.jsx')
  assert.ok(paths.length >= 8, `only ${paths.length} paths read out of SpectrumFooter.jsx`)
  for (const to of paths) {
    assert.ok(!bounces.includes(to), `the footer links ${to}, a category home that only redirects`)
    assert.ok(!dead.has(to), `the footer links ${to}, which is a retired URL`)
    assert.ok(known.has(to), `the footer links ${to}, which the app cannot render`)
  }
})

test('a footer link behind the roadmap flag is a real page when the flag is on, and an unknown route when it is off', () => {
  const dead = retired()
  const bounces = bouncingHomes()
  const on = renderableWithFlag(true)
  const off = renderableWithFlag(false)
  for (const file of ['src/components/spectrum/SpectrumFooter.jsx']) {
    const { gated, src } = footerPaths(file)
    assert.ok(gated.includes('/roadmap'), `${file} lost its flagged Roadmap link, so this check would pass vacuously`)
    assert.match(src, /import \{ TOOL_VOTES_ON \} from/, `${file} gates a link on a flag it does not import`)
    for (const to of gated) {
      assert.ok(!bounces.includes(to) && !dead.has(to), `${file} links ${to}, which bounces or is retired`)
      assert.ok(on.has(to), `${file} links ${to} with the flag on, and the app cannot render it`)
      assert.ok(!off.has(to), `${to} renders with the flag off, so the gate on the footer link guards nothing`)
    }
  }
})

test('the footer names Create groups rather than typing their URLs', () => {
  // The subtractive half. Three of the four rows happened to be right by hand;
  // the guard is that they are no longer written by hand at all, so the next
  // one cannot be wrong.
  //
  // NO TYPED /create/ URL REMAINS. `/create/color` used to be typed here as the
  // "Start with colour" CTA, on the argument that it was a real page. That page
  // is gone (Spectrum is `/`), so the URL is a bounce and a 301, and the CTA now
  // asks the tree like every other row. The expected list is empty, which is the
  // strongest form of this assertion: the file may not type a /create/ route at
  // all.
  const src = stripComments(read('src/components/spectrum/SpectrumFooter.jsx'))
  const createPaths = [...src.matchAll(/(['"])(\/create\/[a-z0-9-]+)\1/g)].map((m) => m[2])
  assert.deepEqual([...new Set(createPaths)], [],
    'SpectrumFooter.jsx types a /create/ category URL again — name the group id and let the tree answer')
  assert.match(src, /categoryDestination\(groupId\)/, 'the footer no longer derives its Create links')
})

// ── THE HOMEPAGE TOOLS GRID AND STEP RAIL ───────────────────────────────────
//
// Three tests stood here and they are deleted, not re-pointed, because their
// subject is deleted: src/pages/Home.jsx rendered a `.htool-head` category grid
// and a five-row STEPS rail, and the whole page was replaced by
// src/pages/Spectrum.jsx.
//
// What they guarded is guarded elsewhere, which is why this is a deletion and
// not a gap:
//   · "link the destination, not the bouncing home" — the rule itself is
//     `categoryDestination()`, asserted directly by the two tests above this
//     comment, and Spectrum's own bench reads it (spectrumFacts.js `BENCH`
//     takes `to: categoryDestination(group.id)`);
//   · "the rail names a tool rather than typing its route" — Spectrum's panels
//     carry no typed routes either, and tests/unit/spectrum-truth.test.js reads
//     every figure and route on that page back to the module that owns it.



test('Brand Starter is hidden from lists and its direct route is held at the edge', async () => {
  const route = '/create/auto-builder'
  const { tool, group } = resolveTool(route)
  assert.equal(tool.hidden, true)
  assert.equal(group.soon, false)
  assert.equal(tool.soon, false)
  assert.ok(createRoutes().includes(route))
  assert.ok(!createTools().some((t) => t.route === route))
  const menu = NAV_SECTIONS.find((s) => s.id === 'create')
  assert.ok(!menu.columns.flat().flatMap((c) => c.tools).some((t) => t.route === route))
  const { TOOL_ENTRIES, queryCommandIndex } = await import('../../src/data/toolIndex.js')
  assert.ok(!TOOL_ENTRIES.some((t) => t.path === route))
  assert.ok(!queryCommandIndex('Brand Starter', { tools: TOOL_ENTRIES }).tools.some((t) => t.path === route))
  const { LIVE_TOOLS, SOON_TOOLS } = await import('../../src/data/helpStart.js')
  assert.ok(![...LIVE_TOOLS, ...SOON_TOOLS].some((t) => t.route === route))
  const { advertisedRoutes } = await import('../../scripts/sync-sitemap.mjs')
  const { prerenderRoutes } = await import('../../scripts/route-matrix.mjs')
  assert.ok(!advertisedRoutes().includes(route))
  assert.ok(!prerenderRoutes().includes(route))
  const { HELD_ROUTES } = await import('../../src/data/legacyRoutes.js')
  assert.ok(HELD_ROUTES.some(([from, to]) => from === route && to === '/tools'))
})

// The four unbuilt tools: in the tree, flagged hidden, listed nowhere, redirecting.
const UNBUILT = ['/create/component-designer', '/create/box-shadow', '/create/ai-prompt', '/create/landing-prompts']

test('unbuilt tools are hidden from every list and their old URLs still redirect', async () => {
  const { TOOL_ENTRIES } = await import('../../src/data/toolIndex.js')
  const { LIVE_TOOLS, SOON_TOOLS } = await import('../../src/data/helpStart.js')
  const { advertisedRoutes } = await import('../../scripts/sync-sitemap.mjs')
  const menu = NAV_SECTIONS.find((s) => s.id === 'create')
  const menuRoutes = menu.columns.flat().flatMap((c) => c.tools).map((t) => t.route)
  for (const route of UNBUILT) {
    const { tool } = resolveTool(route)
    assert.ok(tool, `${route} should still be in the tree`)
    assert.equal(tool.hidden, true, `${route} is not flagged hidden`)
    assert.ok(!createTools().some((t) => t.route === route), `${route} is in createTools()`)
    assert.ok(!menuRoutes.includes(route), `${route} is in the Create menu`)
    assert.ok(!TOOL_ENTRIES.some((t) => t.path === route), `${route} is in the search index`)
    assert.ok(![...LIVE_TOOLS, ...SOON_TOOLS].some((t) => t.route === route), `${route} is counted on /help`)
    assert.ok(!advertisedRoutes().includes(route), `${route} is in the sitemap`)
    assert.ok(createTools({ includeHidden: true }).some((t) => t.route === route), `${route} dropped out of the tree`)
    assert.ok(isSoonPath(route), `${route} is no longer treated as unbuilt`)
    assert.ok(soonRedirect(route), `${route} has no redirect target`)
    assert.ok(createRoutes().includes(route), `${route} lost its route`)
  }
})

test('SiteMap lists visible tools through the shared data helper', () => {
  const group = CREATE_GROUPS.find((g) => g.id === 'ai')
  const tools = listedTools(group)
  assert.ok(tools.some((t) => t.id === 'alt-text'), 'live tools remain listed')
  for (const id of ['ai-prompt', 'landing-prompts']) {
    assert.ok(!tools.some((t) => t.id === id), `${id} is unbuilt and must not be listed`)
    assert.ok(group.tools.some((t) => t.id === id && t.hidden), `${id} should still be in the tree, flagged hidden`)
  }
  assert.ok(!tools.some((t) => t.hidden), 'SiteMap must omit hidden tools')
  const source = stripComments(read('src/pages/SiteMap.jsx'))
  assert.match(source, /listedTools\(group\)/,
    'SiteMap must render the filtered list from listedTools')
})

test('Spectrum bench omits hidden live tools', async () => {
  const { BENCH } = await import('../../src/components/spectrum/spectrumFacts.js')
  const tools = BENCH.flatMap((panel) => panel.tools)
  assert.ok(tools.some((t) => t.id === 'alt-text'), 'the AI bench remains populated')
  assert.ok(!tools.some((t) => t.hidden), 'Spectrum bench must omit hidden tools')
})

test('llms tool lists omit hidden tools and every Soon tool', async () => {
  const { llmsRoutes } = await import('../../scripts/llms-txt.mjs')
  const group = CREATE_GROUPS.find((g) => g.id === 'ai')
  const fixture = { id: 'hidden-soon', label: 'Hidden Soon', route: '/create/hidden-soon', hidden: true, soon: true }
  group.tools.push(fixture)
  try {
    const routes = llmsRoutes()
    assert.ok(routes.tools.some((t) => t.route === '/create/alt-text'), 'live tools remain listed')
    assert.ok(!routes.tools.some((t) => t.route === '/create/auto-builder'), 'llms live tools must omit Brand Starter')
    assert.equal(routes.soon, undefined, 'llms lists no Soon tools at all')
    assert.ok(!routes.tools.some((t) => t.route === '/create/ai-prompt' || t.route === fixture.route), 'llms tools must omit Soon tools')
  } finally {
    group.tools.splice(group.tools.indexOf(fixture), 1)
  }
})
