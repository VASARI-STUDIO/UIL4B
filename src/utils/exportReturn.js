// Leaving Export for the plans page closes the window. This remembers where it was open and the kit, so the browser's Back opens it again there.
const KEY = 'uil4b.exportReturn'
const KEEP_MS = 30 * 60_000

export function rememberExport(path, kit, at = Date.now()) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ path, kit, at })) } catch { /* private mode: Back just shows the page */ }
}

// The kit, once, when a step back in the history lands on the page Export was open on.
export function takeExportReturn(path, stepBack, now = Date.now()) {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    if (!kept || !stepBack || kept.path !== path) return ''
    sessionStorage.removeItem(KEY)
    return now - kept.at < KEEP_MS ? kept.kit || '' : ''
  } catch { return '' }
}
