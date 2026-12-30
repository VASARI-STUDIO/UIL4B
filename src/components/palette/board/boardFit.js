// How the rows share the height between the toolbar and the bottom buttons,
// under 1024px. `panel` is the edit panel being open: rows then stop at 48.
const STRIP = 52 // the 36px full-screen button with 8 around it

export function boardFit({ space, count, panel = false }) {
  // Ten that miss by a few pixels fit when the bottom buttons give up 8.
  if (!panel && count * 44 > space && count * 44 <= space + 8) {
    return { rh: 44, height: count * 44, picture: false, scroll: false, tight: true }
  }
  const want = Math.max(100, Math.round(space * 0.28))
  const top = count < 4 ? 96 : 72
  let rh = Math.min(top, Math.floor((space - want) / count))
  // The picture gives way before a row drops under 48.
  if (rh < 48 && !panel) rh = Math.min(top, Math.max(44, Math.floor(space / count)))
  rh = Math.max(panel ? 48 : 44, rh)
  // With the panel open, a strip too thin for the picture's own button goes to the rows.
  if (panel && space - count * rh < STRIP) rh = Math.max(rh, Math.floor(space / count))
  let height = count * rh
  // Still too many: the list fills the space and scrolls.
  height = Math.min(height, space)
  return { rh, height, picture: space - height >= STRIP, scroll: count * rh > space }
}

// The picker sheet leaves the picked row in sight: how many rows stay above it,
// and which row the list scrolls to.
export function pickerFit({ viewport, top, rh, count, picked }) {
  const rows = Math.max(1, Math.min(count, Math.floor((viewport - top - 540) / rh)))
  const scrollTop = Math.max(0, (picked - rows + 1) * rh)
  return { height: rows * rh, scrollTop, sheet: Math.round(viewport - top - rows * rh) }
}
