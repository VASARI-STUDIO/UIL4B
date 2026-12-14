// The icon pages end at the site footer, with the icon sets' licences as its notice row and
// at most one call to action (the Icon panel's end block) before it: no sales close, no spectrum strip.
//
// Rendered behaviour (one contentinfo, the single CTA at 390/768/1440) is held by tests/user-sim.
// This file holds what can be checked without a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { read, stripComments } from './helpers/source-text.js'
import { toolCarriesCredits, footerClosesSale, footerTheme } from '../../src/components/nav/footerRoutes.js'
import { creditRows } from '../../src/data/iconPackCredits.js'

test('only the Icon and Emoji libraries add the licence notice to the footer', () => {
  for (const path of ['/create/icons', '/create/icons/', '/CREATE/EMOJI', '/create/icons/groups', '/create/icons/groups/arrows']) {
    assert.equal(toolCarriesCredits(path), true, path)
  }
  for (const path of ['/create/palette', '/create/font-gallery', '/create/iconsx', '/tools', '/', '', undefined]) {
    assert.equal(toolCarriesCredits(path), false, String(path))
  }
})

test('app pages and the Icon and Emoji libraries wear SpectrumFooter, other tools wear none, and the old app footer is gone', () => {
  assert.ok(!fs.existsSync('src/components/AppFooter.jsx'), 'AppFooter.jsx is back')
  const app = stripComments(read('src/App.jsx'))
  // The app shell (every account, library, legal and system page) and the two surface indexes.
  assert.equal((app.match(/<SpectrumFooter\b/g) || []).length, 2, 'App.jsx should mount SpectrumFooter in the shell and on the indexes')
  assert.ok(app.includes('{!fullScreen && !routePending && <SpectrumFooter inApp={!footerClosesSale(location.pathname)} theme={footerTheme(location.pathname)} />}'),
    'the shell footer is no longer dropped only for the full-screen view and a pending route (db9de38be), or no longer drops the sales close inside the app')
  // Create tools fill the screen and end without a footer; the Icon and Emoji libraries end with it.
  const tool = stripComments(read('src/pages/CreateTool.jsx'))
  assert.match(tool, /\{carriesCredits && !toolPending && <SpectrumFooter inApp notice=\{<IconCredits/, 'CreateTool no longer mounts SpectrumFooter on the Icon and Emoji libraries only')
  assert.equal((tool.match(/<SpectrumFooter/g) || []).length, 1, 'CreateTool mounts a second footer')
  for (const file of fs.readdirSync('src', { recursive: true })) {
    if (!/\.jsx?$/.test(file)) continue
    assert.ok(!/AppFooter/.test(stripComments(read(`src/${file}`))), `${file} still uses AppFooter`)
  }
})

test('credit rows name each set with its licence and link to its set page', () => {
  const rows = creditRows(['lucide', 'tabler'])
  assert.deepEqual(rows.map((r) => `${r.name} (${r.licenceName})`), ['Lucide (ISC)', 'Tabler Icons (MIT)'])
  assert.ok(rows.every((r) => /^https:\/\//.test(r.url)))
  // A set outside the curated table is credited by its prefix and the Iconify page.
  assert.deepEqual(creditRows(['no-such-set']), [{
    prefix: 'no-such-set', name: 'no-such-set', url: 'https://icon-sets.iconify.design/no-such-set/', licenceName: 'licence on Iconify',
  }])
  // The registry's live answer lays over the table.
  assert.equal(creditRows(['lucide'], () => ({ spdx: 'MIT' }))[0].licenceName, 'MIT')
  assert.deepEqual(creditRows([]), [])
  assert.deepEqual(creditRows(undefined), [])
})

test('the notice row draws nothing with no sets, and has no em dash', () => {
  const src = stripComments(read('src/components/library/IconCredits.jsx'))
  assert.match(src, /rows\.length === 0\) return null/)
  assert.ok(!src.includes('—'), 'IconCredits has an em dash')
})

test('the footer takes a notice slot between the columns and the baseline', () => {
  const src = stripComments(read('src/components/spectrum/SpectrumFooter.jsx'))
  const grid = src.indexOf('sp-footer-grid')
  const notice = src.indexOf('{notice}')
  const legal = src.indexOf('className="sp-footer-legal"')
  assert.ok(grid > -1 && notice > grid && legal > notice, 'the notice slot is not between the grid and the baseline')
})


test('the icon library ends at the footer: no close, no spectrum strip, no sales imports', () => {
  const src = stripComments(read('src/pages/IconEmojiLibrary.jsx'))
  assert.ok(!/SpectrumClose|SpectrumRamp|ig-close|iconPageClose/.test(src), 'a sales close or strip is back on the icon pages')
})

test('the toolbar pins My icons and puts Add icon on the My icons view, not the toolbar', () => {
  const src = stripComments(read('src/pages/IconLibrary.jsx'))
  const bar = src.slice(src.indexOf('<IconFacetBar'), src.indexOf('/>', src.indexOf('showLabel=')))
  assert.ok(bar.length > 100, 'the facet bar element moved, so this would check nothing')
  // My icons is handed to the bar as its pinned end control, a toggle on the My icons view.
  assert.match(bar, /mine=\{\(\s*<button[^>]*className="ig-mine"[^>]*aria-pressed=\{isMyIcons\}/)
  assert.ok(!bar.includes('ig-addbtn') && !bar.includes('count={'), 'Add icon or the visible count is back on the toolbar')
  assert.ok(!/value: 'custom'|id: 'custom'/.test(src), 'My icons is back in the pack menu or the group tray')
  assert.match(src, /ig-mysec-head[\s\S]*addIconButton/)
})

test('the sales close stays on marketing and reading pages, and the dashboard footer is dark', () => {
  for (const path of ['/plans', '/learn', '/learn/brand-colour/', '/discover', '/privacy', '/terms', '/sitemap']) assert.equal(footerClosesSale(path), true, path)
  for (const path of ['/projects', '/projects/abc', '/settings', '/checkout', '/community', '/create/icons', '/no-such-page']) assert.equal(footerClosesSale(path), false, path)
  assert.equal(footerTheme('/projects'), 'dark')
  assert.equal(footerTheme('/projects/'), 'dark')
  for (const path of ['/projects/abc', '/settings', '/learn']) assert.equal(footerTheme(path), undefined, path)
})
