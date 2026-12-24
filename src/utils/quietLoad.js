// Code fetched ahead of need. If such a fetch fails nobody is waiting for it, so main.jsx
// asks here before answering the failure with a page reload.
const inFlight = new Map()

// The file a failure names. Some browsers' messages name none.
const FILE_RE = /([\w.-]+)\.(?:m?js|css)\b/

/**
 * True when `error` is a miss of a fetch made ahead of need that is still running. Something the
 * page does need can fail in the same moment, so the file it names decides. A message that names
 * no file counts as ours: the page stays, rather than reload over someone's work on a guess.
 */
export function quietMiss(error) {
  if (inFlight.size === 0) return false
  const file = FILE_RE.exec(String(error?.message || ''))
  return !file || [...inFlight.keys()].some((name) => file[1].startsWith(name))
}

/** Runs `load`, whose files are called `name`, and swallows its failure: the real request tries again. */
export function quietLoad(name, load) {
  inFlight.set(name, (inFlight.get(name) || 0) + 1)
  const done = () => {
    const left = inFlight.get(name) - 1
    if (left) inFlight.set(name, left)
    else inFlight.delete(name)
  }
  return load().then(done, done)
}
