// The editor's read-only copy of each kit's slot registry (src/data/kitSlots/<kit>.json, made by scripts/kit-slot-client.mjs).
// Each kit is its own chunk, loaded when Edit mode is about to open (preloadKitSlots on hover or focus of the entry), never on a click.
//
//   KITS                 the four v2 kits
//   preloadKitSlots(kit) start loading a kit's copy; resolves to it (and never rejects: null when it cannot load)
//   peekKitSlots(kit)    the copy if it has loaded, else null
//   brandSlots           { kit: { name|line|about: { slotId: limit } } }: the shared words' slots in every kit (small, in the bundle)
import brandSlots from '../../data/kitSlots/brand.json' with { type: 'json' }

export const KITS = Object.freeze(['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b'])
export const SHARED_FIELDS = Object.freeze(['name', 'line', 'about'])
export { brandSlots }

// Literal paths, so the bundler makes one chunk per kit.
const LOADERS = Object.freeze({
  '38-foundry': () => import('../../data/kitSlots/38-foundry.json'),
  '42-fieldwork': () => import('../../data/kitSlots/42-fieldwork.json'),
  '43-daybook': () => import('../../data/kitSlots/43-daybook.json'),
  '45-uil4b': () => import('../../data/kitSlots/45-uil4b.json'),
})

const loaded = new Map()
const asked = new Map()

export const isKit = (kit) => typeof kit === 'string' && Object.hasOwn(LOADERS, kit)
export const peekKitSlots = (kit) => (isKit(kit) ? loaded.get(kit) || null : null)

/** Put a kit's copy in memory without loading it (a test's own copy). */
export function provideKitSlots(kit, reg) {
  if (isKit(kit) && reg) loaded.set(kit, reg)
}

export function preloadKitSlots(kit) {
  if (!isKit(kit)) return Promise.resolve(null)
  if (loaded.has(kit)) return Promise.resolve(loaded.get(kit))
  if (!asked.has(kit)) {
    asked.set(kit, LOADERS[kit]().then((m) => { loaded.set(kit, m.default); return m.default }).catch(() => { asked.delete(kit); return null }))
  }
  return asked.get(kit)
}
