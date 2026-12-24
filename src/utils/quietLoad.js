// Code fetched ahead of need. If such a fetch fails nobody is waiting for it, so main.jsx
// asks here before answering the failure with a page reload.
let inFlight = 0

/** True while a fetch made ahead of need is still running. */
export const quietLoading = () => inFlight > 0

/** Runs `load` and swallows its failure: the real request tries again. */
export function quietLoad(load) {
  inFlight += 1
  const done = () => { inFlight -= 1 }
  return load().then(done, done)
}
