// The one place the editor's page numbers come from. The page foot ("9 / 18"), the phone pager ("9 of 18"), the Pages tab
// ("18/19") and each field's "Shows on: N pages" all read this, so they cannot disagree.
//
// The order rule is the server's (08_v2_book/lib/pagelist.js, `edited()`): pages named in `order` come first, in that order, then the
// rest in the book's own order; a page in `off` is left out, except the cover, which is always on and always first.
import { peekKitSlots } from './slots.js'

/**
 * The exported pages for a book and a set of edits.
 *   base   the book's page ids in its own order, as the server draws it with no edits (a project's book drops pages that have no
 *          words behind them, so for a project pass the live answer's `ids`).
 */
export function editedPages(base, edits) {
  const order = Array.isArray(edits?.pages?.order) ? edits.pages.order : []
  const off = Array.isArray(edits?.pages?.off) ? edits.pages.off : []
  const head = order.filter((x) => base.includes(x))
  const rest = base.filter((x) => !head.includes(x))
  const all = [...head, ...rest]
  const on = all.filter((x) => !off.includes(x) || x === 'cover')
  return {
    all: all.includes('cover') ? ['cover', ...all.filter((x) => x !== 'cover')] : all,
    on: on.includes('cover') ? ['cover', ...on.filter((x) => x !== 'cover')] : on,
  }
}

/**
 * @param kit     the kit id
 * @param edits   the kit's edits ({ pages: { order, off }, ... }), or nothing
 * @param shape   'sample' (the kit's own sample book: the registry's pages) or 'project' (the person's book: pass `opts.base`)
 * @param opts    { base: the book's page ids (project), reg: the kit's slot copy (default: the one loaded) }
 * @returns {
 *   ids      the exported pages, in order, cover first
 *   all      every page, switched-off ones too, in the edited order (the Pages tab's rows)
 *   total    ids.length
 *   folio    (id) => "n / total" for an exported page, '' for a page that is off
 *   pager    (id) => "n of total"
 *   tab      "on / all", for the Pages tab
 *   showsOn  (slotId) => how many pages the slot is drawn on that are on
 * }
 */
export function pageCounts(kit, edits, shape = 'sample', opts = {}) {
  const reg = opts.reg || peekKitSlots(kit)
  const base = Array.isArray(opts.base) ? opts.base : shape === 'sample' && reg ? reg.pages : []
  const { all, on } = editedPages(base, edits)
  const at = new Map(on.map((id, i) => [id, i + 1]))
  const total = on.length
  return {
    ids: on,
    all,
    total,
    number: (id) => at.get(id) || 0,
    folio: (id) => (at.has(id) ? `${at.get(id)} / ${total}` : ''),
    pager: (id) => (at.has(id) ? `${at.get(id)} of ${total}` : ''),
    tab: `${total}/${all.length}`,
    showsOn: (slotId) => {
      const s = reg && Object.hasOwn(reg.slots, slotId) ? reg.slots[slotId] : null
      if (!s) return 0
      let n = 0
      for (const i of s.pages) if (at.has(reg.pages[i])) n += 1
      return n
    },
  }
}
