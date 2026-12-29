// The editor's read-only copy of each v2 kit's slot registry, small enough to load per kit in the browser.
//
//   node scripts/kit-slot-client.mjs            write src/data/kitSlots/<kit>.json (and brand.json) from api/_lib/exportThemes/v2/slots/<kit>.json
//   node scripts/kit-slot-client.mjs --check    exit 1 when a committed copy is out of date
//
// Text slots only (the editor draws no logo or picture edits yet), and never a slot that is a small drawing made of several texts. Per slot: { default, limit, pages: [index into the file's pages],
// shapes: 1 sample | 2 project | 3 both, brand?, size?, lines?, width? }. brand.json lists, per kit, each shared brand field's slots and
// their limits, so a shared word can be written to every kit without loading the other three kits' files.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const FROM = join(HERE, '..', 'api', '_lib', 'exportThemes', 'v2', 'slots')
const TO = join(HERE, '..', 'src', 'data', 'kitSlots')
export const KITS = ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']
export const SHARED_FIELDS = ['name', 'line', 'about']

export function clientCopy(reg) {
  const slots = {}
  for (const [id, s] of Object.entries(reg.slots)) {
    if (s.type !== 'text' || s.drawing) continue
    slots[id] = {
      default: s.default, limit: s.limit,
      pages: s.pages.map((p) => reg.pages.indexOf(p)).filter((i) => i >= 0),
      shapes: (s.shapes.includes('sample') ? 1 : 0) + (s.shapes.includes('project') ? 2 : 0),
      ...(s.brand ? { brand: s.brand } : {}),
      ...(s.fixed ? { fixed: true } : {}),
    }
  }
  return { kit: reg.kit, pages: reg.pages, slots }
}

export function brandCopy(regs) {
  const out = {}
  for (const kit of KITS) {
    out[kit] = {}
    for (const f of SHARED_FIELDS) {
      const ids = {}
      for (const [id, s] of Object.entries(regs[kit].slots)) if (s.type === 'text' && s.brand === f) ids[id] = s.limit
      out[kit][f] = ids
    }
  }
  return out
}

const fmt = (o) => `${JSON.stringify(o)}\n`
export function build() {
  const regs = Object.fromEntries(KITS.map((k) => [k, JSON.parse(readFileSync(join(FROM, `${k}.json`), 'utf8'))]))
  const files = Object.fromEntries(KITS.map((k) => [`${k}.json`, fmt(clientCopy(regs[k]))]))
  files['brand.json'] = fmt(brandCopy(regs))
  return files
}

if (process.argv[1] && process.argv[1].endsWith('kit-slot-client.mjs')) {
  const files = build(), check = process.argv.includes('--check')
  let stale = 0
  mkdirSync(TO, { recursive: true })
  for (const [name, text] of Object.entries(files)) {
    const p = join(TO, name)
    if (check) { if (!existsSync(p) || readFileSync(p, 'utf8').replace(/\r\n/g, '\n') !== text) { stale += 1; console.error(`out of date: ${name}`) } }
    else { writeFileSync(p, text); console.log(`${name} ${text.length} bytes`) }
  }
  if (check) process.exit(stale ? 1 : 0)
}
