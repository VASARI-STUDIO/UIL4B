// The shared slots that are sample content (invoice rows, a status word, the sample tagline). Each is found from the kit's SAMPLE render once, by the words
// the sample draws, and written down by slot id in kit-slot-shared.json: "<kit theme id>|<numbered slot id>": "all.<name>". The book reads that table by id
// (SHARED_IDS in 08_v2_book/lib/blocks.js, patched in by kit-slot-patches.mjs), so what a person types never decides which slot an element is.
//
//   node scripts/kit-slot-share.mjs            write scripts/kit-slot-shared.json
//   node scripts/kit-slot-share.mjs --check    exit 1 when it is out of date
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { slotProbe } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/blocks.js'
import { KITS, SIZES, renderKitPages } from './kit-render-pages.mjs'

export const SHARED_FILE = join(dirname(fileURLToPath(import.meta.url)), 'kit-slot-shared.json')
// the sample words that stand for one shared slot (used here only, to find the slot ids once)
export const SAMPLE_WORDS = {
  'Harlow Joinery': 'all.client-one', 'Mende Studio': 'all.client-two', 'Okoro Print': 'all.client-three',
  '12 Sep': 'all.date-one', '03 Sep': 'all.date-two', '26 Aug': 'all.date-three',
  'Every event, delivered.': 'all.tagline', 'IR 0214': 'all.report-code', 'Open': 'all.open', 'Lodge BAS': 'all.lodge-bas', 'See invoices': 'all.see-invoices',
}
const plain = (html) => String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

export async function sharedIds() {
  const out = {}
  slotProbe.raw = true
  try {
    for (const kit of KITS) for (const size of SIZES) {
      const events = []
      slotProbe.log = (e) => events.push(e)
      try { await renderKitPages(kit, 'sample', size) } finally { slotProbe.log = null }
      for (const e of events) {
        if (e.type !== 'text' || e.id.startsWith('all.')) continue
        const name = SAMPLE_WORDS[plain(e.o.html ?? e.o.h ?? e.o.label ?? '')]
        if (name) out[`${e.P.theme.id}|${e.id}`] = name
      }
    }
  } finally { slotProbe.raw = false }
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
}
export const sharedText = (m) => JSON.stringify(m, null, 1) + '\n'

if (process.argv[1] && process.argv[1].endsWith('kit-slot-share.mjs')) {
  const text = sharedText(await sharedIds())
  if (process.argv.includes('--check')) {
    if (!existsSync(SHARED_FILE) || readFileSync(SHARED_FILE, 'utf8').replace(/\r\n/g, '\n') !== text) { console.log('out of date: kit-slot-shared.json'); process.exit(1) }
  } else { writeFileSync(SHARED_FILE, text); console.log('wrote', Object.keys(JSON.parse(text)).length, 'shared ids') }
}
