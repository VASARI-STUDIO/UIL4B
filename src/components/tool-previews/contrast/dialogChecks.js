// What the Contrast preview dialog measures. Each scene names the jobs the pair does on it (body
// text, large text, UI parts); every pass or fail is read from the one ratio the page works out,
// on the unrounded number, so the dialog can never disagree with the ratio block on the page.
import { TEXT_NEEDS, LARGE_NEEDS, ratioLabel, needsLabel, passes } from './checks.js'

export const JOBS = {
  body: { key: 'body', name: 'Normal text', needs: TEXT_NEEDS },
  large: { key: 'large', name: 'Large text', needs: LARGE_NEEDS },
  ui: { key: 'ui', name: 'UI parts', many: true, needs: LARGE_NEEDS },
}

/** The jobs of the reused Text scene, as its own rows name them. */
export const TEXT_JOBS = [
  { key: 'large', name: 'Large text', needs: LARGE_NEEDS },
  { key: 'body', name: 'Normal text', needs: TEXT_NEEDS },
  { key: 'bold', name: 'Large bold', needs: LARGE_NEEDS },
]
/** The jobs of the reused Form scene. */
export const FORM_JOBS = [
  { key: 'text', name: 'Normal text', needs: TEXT_NEEDS },
  { key: 'heading', name: 'Large text', needs: LARGE_NEEDS },
  { key: 'edge', name: 'UI parts', many: true, needs: LARGE_NEEDS },
]

/** True when the pair fails this job. */
export const fails = (job, ratio) => !passes(ratio, job.needs)

/** One legend entry per job: what it needs, and whether the pair passes. */
export function legendRows(jobs, ratio) {
  return jobs.map((j) => ({ key: j.key, label: j.name, verb: j.many ? 'need' : 'needs', text: needsLabel(j.needs), pass: !fails(j, ratio) }))
}

/** One job's own result, for a footer that already names the job. A fail repeats the name, as it takes the whole line. */
export function jobFlag(job, ratio) {
  const r = ratioLabel(ratio)
  const needs = needsLabel(job.needs)
  return fails(job, ratio)
    ? { tone: 'error', icon: 'x-circle', text: `${job.name} ${job.many ? 'fail' : 'fails'} at ${r}, needs ${needs}` }
    : { tone: 'ok', icon: 'check-circle', text: `Pass at ${r}, needs ${needs}` }
}

/** The footer result for a scene's jobs. `brief` is for a footer that also lists every job and what it needs. */
export function sceneFlag(jobs, ratio) {
  const r = ratioLabel(ratio)
  const bad = jobs.filter((j) => fails(j, ratio))
  if (!bad.length) return { tone: 'ok', icon: 'check-circle', text: `Every part passes, ${r}`, short: 'Every part passes', brief: `All pass, ${r}` }
  const first = bad[0]
  if (bad.length === jobs.length) return { tone: 'error', icon: 'x-circle', text: `Every part fails at ${r}`, short: 'Every part fails', brief: `All fail at ${r}` }
  return { tone: 'error', text: `${first.name} ${first.many ? 'fail' : 'fails'} at ${r}, needs ${needsLabel(first.needs)}`, short: `${first.name} ${first.many ? 'fail' : 'fails'}`, brief: `${first.name} ${first.many ? 'fail' : 'fails'} at ${r}` }
}
