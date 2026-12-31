// Which shared files the build puts together (scripts/chunk-groups.mjs), on small made-up sites.
import test from 'node:test'
import assert from 'node:assert/strict'
import { chunkGroups, planGroups, worth } from '../../scripts/chunk-groups.mjs'

/** A site from { file: { uses, opens, size } }: `uses` are imports, `opens` are import()s. */
function site(files) {
  const id = (name) => (name.startsWith('node_modules/') ? `/repo/${name}` : `/repo/src/${name}`)
  const mods = new Map(Object.keys(files).map((name) => [id(name), {
    isEntry: name === 'main.jsx', code: 'x'.repeat(files[name].size ?? 400), importers: [], dynamicImporters: [],
    importedIds: (files[name].uses || []).map(id), dynamicallyImportedIds: (files[name].opens || []).map(id),
  }]))
  for (const [from, mod] of mods) {
    mod.importedIds.forEach((to) => mods.get(to).importers.push(from))
    mod.dynamicallyImportedIds.forEach((to) => mods.get(to).dynamicImporters.push(from))
  }
  const info = (one) => mods.get(one) || null
  const plan = planGroups(id('main.jsx'), info)
  return { of: (name) => plan.get(id(name)) || null, info, id }
}
const pages = ['pages/A.jsx', 'pages/B.jsx', 'pages/C.jsx']

test('small files shared by overlapping pages become one; a page keeps its own, and the entry its own', () => {
  const s = site({
    'main.jsx': { opens: pages, uses: ['shell.js'] }, 'shell.js': {},
    'pages/A.jsx': { uses: ['one.js', 'two.js', 'mine.js', 'shell.js'] }, 'pages/B.jsx': { uses: ['one.js', 'two.js'] }, 'pages/C.jsx': { uses: ['two.js'] },
    'one.js': {}, 'two.js': {}, 'mine.js': {},
  })
  assert.ok(s.of('one.js'))
  assert.equal(s.of('one.js'), s.of('two.js'))
  assert.equal(s.of('mine.js'), null)
  assert.equal(s.of('shell.js'), null)
  assert.equal(s.of('pages/A.jsx'), null)
})

test('a large file is not put on a page that never asked for it', () => {
  const s = site({
    'main.jsx': { opens: pages }, 'pages/A.jsx': { uses: ['large.js', 'small.js'] }, 'pages/B.jsx': { uses: ['large.js', 'small.js'] }, 'pages/C.jsx': { uses: ['small.js'] },
    'large.js': { size: 90_000 }, 'small.js': {},
  })
  assert.notEqual(s.of('large.js'), s.of('small.js'))
  assert.ok(worth({ pages: new Set('ab'), kb: 20 }, { pages: new Set('abc'), kb: 1 }) < 0)
})

test('code that brings a sheet or a library is left alone', () => {
  const s = site({
    'main.jsx': { opens: pages }, 'pages/A.jsx': { uses: ['styled.jsx', 'zip.js', 'plain.js'] }, 'pages/B.jsx': { uses: ['styled.jsx', 'zip.js', 'plain.js'] }, 'pages/C.jsx': {},
    'styled.jsx': { uses: ['styled.css'] }, 'styled.css': {}, 'zip.js': { uses: ['node_modules/zip/index.js'] }, 'node_modules/zip/index.js': {}, 'plain.js': {},
  })
  assert.equal(s.of('styled.jsx'), null)
  assert.equal(s.of('zip.js'), null)
  assert.ok(s.of('plain.js'))
})

test('a file stays with the sheet the same pages share, however far down it is imported', () => {
  const s = site({
    'main.jsx': { opens: pages }, 'pages/A.jsx': { uses: ['a.css', 'both.css', 'top.js'] }, 'pages/B.jsx': { uses: ['both.css', 'top.js'] }, 'pages/C.jsx': {},
    'a.css': {}, 'both.css': {}, 'top.js': { uses: ['below.js'] }, 'below.js': {},
  })
  assert.equal(s.of('top.js'), null)
  assert.equal(s.of('below.js'), null)
})

test('two files are not merged round one that sits between them', () => {
  // top and base would pay to merge, but top needs middle and middle needs base. The sheet keeps middle where it is.
  const s = site({
    'main.jsx': { opens: [...pages, 'pages/D.jsx'] }, 'pages/A.jsx': { uses: ['a.css', 'three.css', 'top.js'] }, 'pages/B.jsx': { uses: ['three.css', 'top.js'] },
    'pages/C.jsx': { uses: ['three.css', 'middle.js'] }, 'pages/D.jsx': { uses: ['base.js'] },
    'a.css': {}, 'three.css': {}, 'top.js': { uses: ['middle.js'] }, 'middle.js': { uses: ['base.js'] }, 'base.js': {},
  })
  assert.equal(s.of('middle.js'), null)
  assert.ok(s.of('top.js') && s.of('base.js'))
  assert.notEqual(s.of('top.js'), s.of('base.js'))
})

test('code that is loaded on demand is never merged with code a page starts with', () => {
  const s = site({
    'main.jsx': { opens: pages }, 'pages/A.jsx': { uses: ['send.js', 'plain.js'], opens: ['queue.js'] }, 'pages/B.jsx': { uses: ['queue.js', 'plain.js'] }, 'pages/C.jsx': { uses: ['queue.js', 'plain.js'] },
    'send.js': {}, 'queue.js': {}, 'plain.js': {},
  })
  assert.equal(s.of('queue.js'), null)
  assert.ok(s.of('plain.js'))
})

test('a merge that would drag a large file onto other pages is refused', () => {
  // near and far would pay to merge on size alone, but far needs large, which pages C and D never use.
  // A opens large on demand as well, so it keeps a file of its own.
  const s = site({
    'main.jsx': { opens: [...pages, 'pages/D.jsx'] }, 'pages/A.jsx': { uses: ['near.js', 'far.js'], opens: ['large.js'] }, 'pages/B.jsx': { uses: ['near.js', 'far.js'] },
    'pages/C.jsx': { uses: ['near.js'] }, 'pages/D.jsx': { uses: ['near.js'] },
    'near.js': {}, 'far.js': { uses: ['large.js'] }, 'large.js': { size: 90_000 },
  })
  assert.ok(s.of('near.js') && s.of('far.js'))
  assert.notEqual(s.of('near.js'), s.of('far.js'))
})

test('two groups whose largest files share a name stay two files', () => {
  const s = site({
    'main.jsx': { opens: [...pages, 'pages/D.jsx'] }, 'pages/A.jsx': { uses: ['one/rows.js'] }, 'pages/B.jsx': { uses: ['one/rows.js'] },
    'pages/C.jsx': { uses: ['two/rows.js'] }, 'pages/D.jsx': { uses: ['two/rows.js'] }, 'one/rows.js': {}, 'two/rows.js': {},
  })
  assert.ok(s.of('one/rows.js') && s.of('two/rows.js'))
  assert.notEqual(s.of('one/rows.js'), s.of('two/rows.js'))
})

test('the windows every page loads share a file, and the search window does not depend on it', () => {
  const windows = ['components/CommandPalette.jsx', 'components/ProUpgradeModal.jsx', 'components/LoginPopup.jsx']
  const s = site({
    'main.jsx': { opens: [...pages, ...windows, 'node_modules/lenis/index.js'] }, 'pages/A.jsx': { uses: ['facts.js'] }, 'pages/B.jsx': {}, 'pages/C.jsx': {},
    'components/CommandPalette.jsx': { uses: ['facts.js'] }, 'components/ProUpgradeModal.jsx': { uses: ['facts.js', 'form.jsx'] }, 'components/LoginPopup.jsx': { uses: ['form.jsx'] },
    'form.jsx': { uses: ['form.css'] }, 'form.css': {}, 'facts.js': {}, 'node_modules/lenis/index.js': {},
  })
  for (const name of ['components/ProUpgradeModal.jsx', 'components/LoginPopup.jsx', 'form.jsx', 'form.css', 'node_modules/lenis/index.js']) assert.equal(s.of(name), 'popups', name)
  assert.equal(s.of('components/CommandPalette.jsx'), null)
  assert.notEqual(s.of('facts.js'), 'popups')
})

test('the build asks once per file and gets a name or null', () => {
  const s = site({ 'main.jsx': { opens: pages }, 'pages/A.jsx': { uses: ['one.js'] }, 'pages/B.jsx': { uses: ['one.js'] }, 'pages/C.jsx': {}, 'one.js': {} })
  const group = chunkGroups()
  const ctx = { getModuleInfo: s.info }
  assert.equal(group(s.id('one.js'), ctx), 'shared-one')
  assert.equal(group(s.id('pages/C.jsx'), ctx), null)
})
