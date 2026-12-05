// Source checks for two components the unit suite cannot render (no JSX loader):
// the pairs table gives every "to fix" row a reason and a way out, and the semantic
// sheet preview is blurred for an account that cannot export it.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (p) => fs.readFileSync(path.join(process.cwd(), p), 'utf8')

test('pairs table: the reason and the Choose a hue button follow needsFix, not only Fail', () => {
  const src = read('src/components/semantic/PairsTable.jsx')
  assert.match(src, /needsFix\(lp\) \|\| needsFix\(dp\)/, 'a row is to fix when either mode needs it')
  assert.match(src, /\{fix && \(\s*<span className="stc-pt-fix">/, 'the fix block renders for every row that needs fixing')
  assert.ok(!/res\.key === 'fail' && \(\s*<span className="stc-pt-fix">/.test(src), 'the fix block is no longer Fail only')
  assert.match(src, /stc:focus-role/, 'the button still asks the page to focus the role')
  assert.match(src, /passes only for large text \(18\.66px bold or 24px\)\. Body text needs \$\{p\.needs\}:1\./)
})

test('semantic sheet preview: blurred and marked Pro file when the plan cannot export it', () => {
  const src = read('src/components/export/ExportFreePreview.jsx')
  assert.match(src, /const sheetLocked = kind === 'semantic' && \(locked \|\| \(planKnown !== false && !isPro\)\)/)
  assert.match(src, /data-locked=\{sheetLocked \? '' : undefined\}/, 'the sheet image carries the lock mark')
  assert.match(src, /sheetLocked && shown\?\.src/, 'the Pro file chip shows over the sheet')
  const css = read('src/styles/pages/export-preview.css')
  assert.match(css, /\.xfp-img\[data-locked\]\{[^}]*filter:blur\(5px\)/, 'the same blur as the code veil')
})
