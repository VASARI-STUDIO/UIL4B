// Palette Builder Undo walks back through the history log, one board per press.
// Pure, with `signatureOf` passed in so `node --test` can import it.

/**
 * The board one step older than `current` in `history` (newest first), or null.
 * `current` is found by its signature: when it is in the log, the walk starts
 * below it, so repeated presses keep going back; when it is not (a change still
 * inside the recording delay), the newest logged board that differs is the one
 * before it.
 */
export function previousBoard(history, current, signatureOf) {
  const sig = signatureOf(current)
  const list = Array.isArray(history) ? history : []
  const at = list.findIndex((h) => signatureOf(h) === sig)
  return list.slice(at + 1).find((h) => signatureOf(h) !== sig) || null
}
