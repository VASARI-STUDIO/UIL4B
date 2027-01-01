// One hash per kit page (sample and project brand, wide and A4), with the slot attributes (data-slot, data-kind, data-fixed) taken out: what a kit
// drew before slot ids existed. tests/unit/export-kit-edits.test.js (test 9) compares today's pages with tests/fixtures/kit-pages-base.json.
//
//   node scripts/kit-parity-hashes.mjs --from-ref 9969b3986   write the fixture from the kit copy at that commit (plus the slot layer, without ids)
//   node scripts/kit-parity-hashes.mjs --check                exit 1 when today's pages differ from the fixture
//   node scripts/kit-parity-hashes.mjs --print                print today's hashes (used by --from-ref in a child process)
//
// --from-ref puts the rebuilt kit copy in place of fonts/v2 while a child process renders it (the kits read fonts and pictures from beside their code),
// then puts the working copy back, also when the render fails.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const FIXTURE = join(ROOT, 'tests', 'fixtures', 'kit-pages-base.json')
export const stripSlots = (html) => html.replace(/ data-(?:slot|kind)="[^"]*"/g, '').replace(/ data-fixed(?:="[^"]*")?(?=[ >])/g, '')

// The covers print the current month, so the pages are drawn with the clock held at the month the fixture was made in.
const FIXTURE_DAY = Date.UTC(2026, 11, 15, 12)
async function atFixtureDay(draw) {
  const RealDate = globalThis.Date
  globalThis.Date = class extends RealDate {
    constructor(...a) { super(...(a.length ? a : [FIXTURE_DAY])) }
    static now() { return FIXTURE_DAY }
  }
  try { return await draw() } finally { globalThis.Date = RealDate }
}

export async function pageHashes() {
  const { KITS, SIZES, SHAPES, renderKitPages } = await import('./kit-render-pages.mjs')
  return atFixtureDay(async () => {
    const out = {}
    for (const k of KITS) for (const shape of SHAPES) for (const size of SIZES) for (const p of await renderKitPages(k, shape, size)) {
      out[`${k}/${shape}/${size}/${p.id}`] = createHash('sha1').update(stripSlots(p.html)).digest('hex')
    }
    return out
  })
}
export const hashText = (h) => JSON.stringify(h, null, 1) + '\n'

function fromRef(ref) {
  const { layerFromGit, V2_REL } = awaitedLayer
  const dir = mkdtempSync(join(ROOT, 'scripts', '.parity-'))
  const live = join(ROOT, V2_REL), keep = join(dir, 'live')
  try {
    const built = layerFromGit(ref, join(dir, 'base'), { ids: false })
    mkdirSync(keep)
    renameSync(live, join(keep, 'v2'))
    try {
      renameSync(built, live)
      return execFileSync('node', [fileURLToPath(import.meta.url), '--print'], { cwd: ROOT, maxBuffer: 1 << 26 }).toString()
    } finally {
      if (existsSync(live)) rmSync(live, { recursive: true, force: true })
      renameSync(join(keep, 'v2'), live)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
let awaitedLayer
if (process.argv[1] && process.argv[1].endsWith('kit-parity-hashes.mjs')) {
  const args = process.argv.slice(2)
  if (args[0] === '--print') process.stdout.write(hashText(await pageHashes()))
  else if (args[0] === '--check') {
    const have = hashText(await pageHashes()), want = readFileSync(FIXTURE, 'utf8').replace(/\r\n/g, '\n')
    if (have !== want) { console.log('kit pages differ from tests/fixtures/kit-pages-base.json'); process.exit(1) }
    console.log('parity ok')
  } else if (args[0] === '--from-ref') {
    awaitedLayer = await import('./kit-slot-layer.mjs')
    mkdirSync(dirname(FIXTURE), { recursive: true })
    const text = fromRef(args[1])
    writeFileSync(FIXTURE, text)
    console.log('wrote', Object.keys(JSON.parse(text)).length, 'page hashes')
  }
}
