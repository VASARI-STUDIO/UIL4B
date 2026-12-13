// THE SERVED PHONE BAR AND THE REAL ONE MUST BE THE SAME BAR.
//
// scripts/phone-bar-shell.mjs writes a static copy of the bottom bar into every
// prerendered route; src/components/nav/PhoneTabBar.jsx adopts it and React
// swaps the contents. The script cannot import JSX, so it carries its own copy
// of the glyph markup. If the two drift, the bar visibly changes shape the
// moment JavaScript arrives. This pins: tab ids, labels, hrefs and order (from
// PHONE_TABS and the component), the Menu button, the nav's name, the glyph
// markup, and which tab is current per route.
//
// MUTATION (seen red, then restored): change one label in PHONE_TABS's source
// ('Discover' to 'Explore') in the shell's input and "labels, hrefs and order"
// fails; change one glyph path digit in phone-bar-shell.mjs and "glyph markup"
// fails.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { phoneBarShell, applyPhoneBar, NO_BAR_ROUTES } from '../../scripts/phone-bar-shell.mjs'
import { PHONE_TABS } from '../../src/data/navigation.js'

const read = (p) => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const component = read('src/components/nav/PhoneTabBar.jsx')
const foldersGlyph = read('src/components/nav/FoldersGlyph.jsx')

// Every <path>/<circle> in a chunk of markup or JSX, as "tag|attr=value;...".
function shapes(src) {
  const out = []
  for (const m of src.matchAll(/<(path|circle)\s+([^>]*?)\/?>/g)) {
    const attrs = [...m[2].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)].map((a) => `${a[1]}=${a[2]}`).sort()
    out.push(`${m[1]}|${attrs.join(';')}`)
  }
  return out
}
function fn(name) {
  const start = component.indexOf(`function ${name}(`)
  assert.ok(start >= 0, `${name} not found in PhoneTabBar.jsx`)
  const end = component.indexOf('\n}\n', start)
  return component.slice(start, end)
}

const shell = phoneBarShell('/home')
const tabs = [...shell.matchAll(/<a class="pnav-tab[^"]*" href="([^"]+)"[^>]*>(<svg.*?<\/svg>)<span>([^<]+)<\/span><\/a>/g)]
  .map((m) => ({ href: m[1], svg: m[2], label: m[3] }))
const menu = shell.match(/<button type="button" class="pnav-tab pnav-tab--menu"[^>]*>(<svg.*?<\/svg>)<span>([^<]+)<\/span><\/button>/)

test('shell tabs match PHONE_TABS: labels, hrefs and order', () => {
  assert.equal(PHONE_TABS.length, 3)
  assert.deepEqual(
    tabs.map((t) => [t.label, t.href]),
    PHONE_TABS.map((t) => [t.label, t.to]),
  )
  assert.deepEqual(PHONE_TABS.map((t) => t.label), ['Tools', 'Discover', 'Dashboard'])
})

test('shell ends with a Menu button, and has no You tab', () => {
  assert.ok(menu, 'Menu button missing from the shell')
  assert.equal(menu[2], 'Menu')
  assert.match(component, /<span>Menu<\/span>/)
  assert.ok(shell.indexOf('pnav-tab--menu') > shell.lastIndexOf('<a class="pnav-tab'), 'Menu must come after the links')
  assert.doesNotMatch(shell, />You</)
})

test('shell nav is the component\'s nav: same name, inert until adopted', () => {
  assert.match(shell, /<nav class="pnav-tabs" id="boot-tabs" aria-label="App sections" aria-hidden="true" inert>/)
  assert.match(component, /aria-label', 'App sections'/)
  assert.match(component, /getElementById\('boot-tabs'\)/)
  assert.match(component, /host\.className = 'pnav-tabs'/)
})

test('glyph markup in the shell is the component\'s, tab by tab', () => {
  const byId = { create: shapes(fn('PaletteGlyph')), discover: shapes(fn('CompassGlyph')), dashboard: shapes(foldersGlyph), menu: shapes(fn('MenuLinesGlyph')) }
  const ids = [...PHONE_TABS.map((t) => t.id), 'menu']
  const svgs = [...tabs.map((t) => t.svg), menu[1]]
  ids.forEach((id, i) => {
    assert.ok(byId[id].length > 0, `no shapes parsed for ${id}`)
    assert.deepEqual(shapes(svgs[i]), byId[id], `glyph for ${id} differs`)
  })
})

test('shell svg wrapper has the size and stroke the component draws', () => {
  assert.match(component, /viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round'/)
  for (const t of tabs) assert.match(t.svg, /^<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">/)
  assert.match(component, /FoldersGlyph size=\{20\}/)
})

const current = (route) => [...phoneBarShell(route).matchAll(/<a class="pnav-tab is-current" href="([^"]+)" aria-current="page"/g)].map((m) => m[1])

test('the current tab in the shell follows the route; Home, Learn and Plans have none', () => {
  assert.deepEqual(current('/tools'), ['/tools'])
  assert.deepEqual(current('/create/palette'), ['/tools'])
  assert.deepEqual(current('/discover'), ['/discover'])
  assert.deepEqual(current('/projects'), ['/projects'])
  for (const r of ['/', '/home', '/learn', '/plans', '/settings']) assert.deepEqual(current(r), [], r)
  assert.doesNotMatch(phoneBarShell('/tools'), /pnav-tab--menu[^>]*is-current|is-current[^>]*pnav-tab--menu/)
})

test('the has-tabbar line is a phone-only class add, and applyPhoneBar inserts once before </body>', () => {
  assert.match(shell, /matchMedia\('\(max-width:767px\)'\)\.matches\)document\.documentElement\.classList\.add\('has-tabbar'\)/)
  const out = applyPhoneBar('<html><body><div id="root"></div></body></html>', '/tools')
  assert.equal(out.match(/id="boot-tabs"/g).length, 1)
  assert.ok(out.indexOf('boot-tabs') < out.indexOf('</body>'))
  assert.throws(() => applyPhoneBar('<html></html>', '/tools'), /no <\/body>/)
})

// /login and /onboarding render above PillNav in App.jsx, so no bar and no flag.
// MUTATION: drop '/login' from NO_BAR_ROUTES and this fails.
test('login and onboarding shells carry no bar and no has-tabbar flag', () => {
  assert.deepEqual(NO_BAR_ROUTES, ['/login', '/onboarding'])
  for (const r of ['/login', '/login/', '/Onboarding', '/onboarding']) {
    assert.equal(phoneBarShell(r), '', `${r} must get no bar`)
    assert.equal(applyPhoneBar('<body></body>', r), '<body></body>')
  }
  assert.match(phoneBarShell('/home'), /id="boot-tabs"/)
  // A shell served at one of those paths (a rewrite) takes the flag back off at runtime.
  assert.match(phoneBarShell('/home'), /login\|onboarding/)
})

test('App.jsx keeps the same skip list and suppresses the bar on those routes', () => {
  const app = read('src/App.jsx')
  const m = app.match(/const NO_BAR_PATHS = new Set\(\[([^\]]*)\]\)/)
  assert.ok(m, 'NO_BAR_PATHS missing from App.jsx')
  assert.deepEqual([...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]), NO_BAR_ROUTES)
  assert.match(app, /suppressPhoneBar\(noBar\)/)
  assert.match(component, /export function suppressPhoneBar/)
})
