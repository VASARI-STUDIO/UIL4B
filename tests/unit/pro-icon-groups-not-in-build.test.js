// A Pro icon group's list of icons is Pro data: /api/ai?library=icongroups serves it
// to Pro accounts (api/_lib/library/iconGroups.pro.js), and the browser ships only a
// stub per group (src/data/iconGroups.js). Every file in the client build is served
// to anyone with no login, so a list that slips into a chunk, a locale or a copy
// table is a list handed out.
//
// WHAT IT CHECKS
// The client is built with Vite into a scratch folder and every emitted file is read
// from disk. A group "appears" when three of its icon ids sit next to each other, in
// order, whatever the quotes and spacing a minifier left between them. A run of
// three, not one id: a single id such as `lucide:heart` is ordinary text elsewhere
// (a free group, a pack list). Runs that a free group also contains are not needles.
//
// The same scan covers the source files that feed the build and could carry a list
// without a chunk showing it: the locale files, the gallery gate copy and the shelf
// of free-group glyphs.
//
// CONTROLS (so a green result means the scan can see)
//   · the detector finds each Pro group when the group is written out in a build-like
//     shape, with single quotes, double quotes, backticks and minified spacing;
//   · the detector does not fire on a free group's own list;
//   · the build is real: it carries the stub's group id and the app shell.
//
// HOW TO SEE IT FAIL
//   · `import { PRO_ICON_GROUPS } from '../../api/_lib/library/iconGroups.pro.js'` in
//     any file under src/ that the app imports -> the build test goes red naming
//     the group and the file;
//   · paste one Pro group's id list into src/locales/en.json -> the source test.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { PRO_ICON_GROUPS } from '../../api/_lib/library/iconGroups.pro.js'
import { PREMADE_ICON_GROUPS } from '../../src/data/iconGroups.js'

const ROOT = process.cwd()
const RUN = 3
const outDir = path.join(os.tmpdir(), `uil4b-pro-groups-${process.pid}-${Date.now()}`)

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// `id1`, then a quote, a comma, optional space and a quote, then `id2`; the opening and
// closing quote of the whole run are not required, so a template string or JSON both match.
const SEP = '["\'`]\\s*,\\s*["\'`]'

function windows(ids) {
  const out = []
  for (let i = 0; i + RUN <= ids.length; i++) out.push(ids.slice(i, i + RUN))
  return out
}
const patternOf = (run) => new RegExp(run.map(escape).join(SEP))
const key = (run) => run.join('|')

// Runs the free groups also contain: not evidence of a Pro list.
const FREE_RUNS = new Set(
  PREMADE_ICON_GROUPS.filter((g) => Array.isArray(g.icons)).flatMap((g) => windows(g.icons).map(key)),
)

const NEEDLES = PRO_ICON_GROUPS.map((g) => ({
  id: g.id,
  patterns: windows(g.icons).filter((run) => !FREE_RUNS.has(key(run))).map(patternOf),
}))

function leaks(text) {
  return NEEDLES.filter((n) => n.patterns.some((p) => p.test(text))).map((n) => n.id)
}

function readTree(dir, base = dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) { files.push(...readTree(p, base)); continue }
    files.push({ name: path.relative(base, p).replace(/\\/g, '/'), text: fs.readFileSync(p, 'latin1') })
  }
  return files
}

let built = null
async function build() {
  if (built) return built
  const { build: viteBuild } = await import('vite')
  await viteBuild({ root: ROOT, logLevel: 'silent', build: { outDir, emptyOutDir: true } })
  built = readTree(outDir)
  return built
}

test.after(() => {
  try { fs.rmSync(outDir, { recursive: true, force: true }) } catch { /* best effort */ }
})

test('CONTROL: the detector finds every Pro group in each way a build might write it', () => {
  assert.ok(PRO_ICON_GROUPS.length >= 15, 'the Pro group list is not empty')
  for (const g of PRO_ICON_GROUPS) {
    assert.ok(NEEDLES.find((n) => n.id === g.id).patterns.length > 0, `${g.id} has no needles left after excluding free runs`)
    const q = (s) => g.icons.map((i) => `${s}${i}${s}`)
    for (const text of [`[${q("'").join(', ')}]`, `[${q('"').join(',')}]`, `[${q('`').join(',')}]`, JSON.stringify({ a: g.icons })]) {
      assert.ok(leaks(text).includes(g.id), `the detector missed ${g.id} written as ${text.slice(0, 40)}`)
    }
  }
})

test('CONTROL: a free group is not mistaken for a Pro one', () => {
  for (const g of PREMADE_ICON_GROUPS.filter((x) => Array.isArray(x.icons))) {
    assert.deepEqual(leaks(JSON.stringify(g.icons)), [], `free group ${g.id} reads as a Pro list`)
  }
})

test('no file in the client build carries a Pro icon group list', async () => {
  const files = await build()
  assert.ok(files.length > 10, 'the build emitted files')
  const shell = files.find((f) => f.name === 'index.html')
  assert.ok(shell, 'the build has an index.html')
  assert.ok(
    files.some((f) => f.name.endsWith('.js') && f.text.includes('payment-brands')),
    'CONTROL: the stub group ids are in the build, so this is the real client',
  )
  const found = []
  for (const f of files) {
    if (!/\.(js|mjs|css|html|json|txt|map)$/.test(f.name)) continue
    for (const id of leaks(f.text)) found.push(`${id} in ${f.name}`)
  }
  assert.deepEqual(found, [], `Pro icon group lists reached the client build: ${found.join('; ')}`)
})

test('no source that feeds the build carries a Pro icon group list', () => {
  const sources = [
    ...fs.readdirSync(path.join(ROOT, 'src/locales')).filter((n) => n.endsWith('.json')).map((n) => `src/locales/${n}`),
    'src/data/galleryGateCopy.js',
    'src/components/spectrum/iconGroupShelf.js',
  ]
  const found = []
  for (const rel of sources) {
    for (const id of leaks(fs.readFileSync(path.join(ROOT, rel), 'utf8'))) found.push(`${id} in ${rel}`)
  }
  assert.deepEqual(found, [])
})

test('the shelf draws free groups only', async () => {
  const { ICON_GROUP_SHELF } = await import('../../src/components/spectrum/iconGroupShelf.js')
  const free = new Set(PREMADE_ICON_GROUPS.filter((g) => g.access === 'free').map((g) => g.id))
  for (const id of Object.keys(ICON_GROUP_SHELF)) assert.ok(free.has(id), `the shelf holds glyphs for ${id}, which is not a free group`)
})
