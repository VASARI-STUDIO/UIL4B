// A selected, current, pressed or hovered row is marked by a full-row wash, its
// text colour and weight, or a full outline. It is never marked by a stripe, bar
// or inset on its left (inline-start) edge. This scans every stylesheet in src/.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { stripCss } from '../helpers/strip-comments.js'

const STATE = /(\.is-(on|active|sel|selected|picked|current|chosen|open)\b|\.active\b|:active\b|:hover\b|:checked\b|\[aria-(current|selected|pressed|checked)[^\]]*\]|\[data-(active|on|selected|current)[^\]]*\]|\[open\])/
const PSEUDO = /::?(before|after)\b/

function sheets(dir, out = []) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name)
    if (f.isDirectory()) sheets(p, out)
    else if (f.name.endsWith('.css')) out.push(p)
  }
  return out
}

function rules(css) {
  const out = []
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m
  while ((m = re.exec(css))) {
    for (const sel of m[1].split(',')) out.push({ sel: sel.trim(), body: m[2] })
  }
  return out
}

// A left-edge stripe drawn on the element itself.
const edgeOnElement = (body) =>
  /border-(left|inline-start)(-width|-color)?\s*:\s*(?!0[\s;]|0$|none|transparent)[^;]+/.test(body) ||
  /box-shadow\s*:[^;]*inset\s+[1-9][\d.]*(px|rem|em)?\s+0(\s|;|,|$)/.test(body)

// A left inset shadow kept in a custom property, for state rules to pick up.
const edgeInToken = (body) => /--[\w-]+\s*:\s*inset\s+[1-9][\d.]*(px|rem|em)?\s+0(\s|;|,|$)/.test(body)

// A thin bar drawn by a pseudo-element against the left edge.
const edgeBar = (body) =>
  /(^|;|\s)(left|inset-inline-start)\s*:\s*(0|calc\([^;]*\))(px)?\s*(;|$)/.test(body) &&
  /(^|;|\s)width\s*:\s*[1-4](\.\d+)?px/.test(body)

const stateless = (sel) => sel.replace(new RegExp(STATE.source, 'g'), '').replace(/\s+/g, ' ').trim()

const files = sheets(path.join(process.cwd(), 'src'))

test('the scan reads a real population of stylesheets and state rules', () => {
  assert.ok(files.length > 50, `only ${files.length} stylesheets found`)
  const stateRules = files.flatMap((f) => rules(stripCss(fs.readFileSync(f, 'utf8')))).filter((r) => STATE.test(r.sel))
  assert.ok(stateRules.length > 500, `only ${stateRules.length} state rules found`)
})

test('no selected, current, pressed or hovered state draws a left-edge marker', () => {
  const hits = []
  for (const f of files) {
    const all = rules(stripCss(fs.readFileSync(f, 'utf8')))
    const bars = new Set(all.filter((r) => PSEUDO.test(r.sel) && edgeBar(r.body)).map((r) => stateless(r.sel)))
    for (const r of all) {
      const rel = path.relative(process.cwd(), f).replaceAll('\\', '/')
      if (edgeInToken(r.body)) hits.push(`${rel}: ${r.sel} (custom property)`)
      if (!STATE.test(r.sel)) continue
      if (edgeOnElement(r.body)) hits.push(`${rel}: ${r.sel}`)
      else if (PSEUDO.test(r.sel) && (edgeBar(r.body) || bars.has(stateless(r.sel)))) hits.push(`${rel}: ${r.sel}`)
    }
  }
  assert.deepEqual(hits, [], `left-edge state markers:\n${hits.join('\n')}`)
})
