// The Pages tab's and the strip's arithmetic, with no DOM so a test can run it.
//
//   moveTarget(mids, from, y)             where a dragged row lands: its new index, from the rows' centres (the cover keeps place 0)
//   keyTarget(from, dir, n)               Alt+Up/Down: the new index, never past the ends and never above the cover
//   reorder(list, from, to)               the list with one item moved
//   fullIndexFor(fullAll, id, prevId)     the store's movePage index for "put `id` right after `prevId`" (the store counts pages that are
//                                         not in the book too, the rows do not)
//   needsWords(regPages, all)             pages the kit has that the person's book leaves out until they are filled in
//   centreLeft(itemLeft, itemW, viewW, scrollW)   the strip's scrollLeft that puts one thumbnail in the middle, clamped
//   zoomShift(rect, frameW, frameH, scale)        the phone's zoom: where to shift the scaled page so the word is in the middle
//   rowState({ off, needs, edited, moving })      the one state word of a row
export function moveTarget(mids, from, y) {
  const n = mids.length
  let k = 0
  for (let i = 0; i < n; i += 1) if (i !== from && mids[i] < y) k += 1
  return Math.min(Math.max(k, 1), n - 1)
}

export function keyTarget(from, dir, n) {
  if (from < 1) return from
  return Math.min(Math.max(from + dir, 1), n - 1)
}

export function reorder(list, from, to) {
  const next = list.slice()
  const [it] = next.splice(from, 1)
  next.splice(to, 0, it)
  return next
}

export function fullIndexFor(fullAll, id, prevId) {
  const rest = fullAll.filter((x) => x !== id)
  const at = rest.indexOf(prevId)
  return at < 0 ? 1 : at + 1
}

export function needsWords(regPages, all) {
  const have = new Set(all)
  return regPages.filter((id) => !have.has(id))
}

export function centreLeft(itemLeft, itemW, viewW, scrollW) {
  const max = Math.max(0, scrollW - viewW)
  return Math.min(max, Math.max(0, Math.round(itemLeft - (viewW - itemW) / 2)))
}

export function zoomShift(rect, frameW, frameH, scale = 2) {
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2
  const clamp = (v, lo) => Math.min(0, Math.max(lo, v))
  return { x: clamp(frameW / 2 - cx * scale, frameW * (1 - scale)), y: clamp(frameH / 2 - cy * scale, frameH * (1 - scale)) }
}

export function rowState({ off, needs, edited, moving }) {
  if (moving) return moving
  if (needs) return 'Needs words'
  if (off) return 'Off'
  return edited ? 'Edited' : ''
}
