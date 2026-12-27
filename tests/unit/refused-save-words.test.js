// What a person reads when the browser refuses to store a change.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { syncFailureMessage, sayKept, UNSTORED_MESSAGE } from '../../src/utils/projectSync.js'

test('a refused sync does not suggest signing out while only this tab holds the changes', () => {
  const held = syncFailureMessage('permission-denied', null, { held: true })
  assert.doesNotMatch(held, /signing out/i)
  assert.match(held, /Keep this tab open/)
  assert.match(syncFailureMessage('permission-denied', null), /Signing out and back in/)
})

test('a save the browser refused is not announced as saved', () => {
  const said = []
  const say = (...args) => said.push(args)
  sayKept(say, true, 'Project saved')
  sayKept(say, false, 'Project saved')
  assert.deepEqual(said, [[UNSTORED_MESSAGE, 'error'], ['Project saved']])
})

// Every place that announces a save, a tint save, a type system, a duplicate or a rename.
const SAYS_SAVED = [
  'src/components/semantic/ProjectPanel.jsx',
  'src/components/discover/PaletteGalleryGrid.jsx',
  'src/hooks/useSaveTypeSystem.js',
  'src/hooks/useParkedKit.js',
  'src/contexts/SaveOverContext.jsx',
  'src/pages/PaletteBuilder.jsx',
  'src/pages/TintTool.jsx',
  'src/pages/ProjectDetail.jsx',
]

test('no save, duplicate or rename toasts its success past that check', () => {
  const direct = /toast\??\.?\(\s*(?:\{\s*(?:message:|first:))?\s*['`](?:Project saved|Saved to (?!this browser)|Saved over|Saved \$\{|Updated: |Duplicated|Renamed|\$\{trimmed\} saved)/
  for (const file of SAYS_SAVED) {
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, direct, file)
    assert.match(source, /sayProjectKept\(/, file)
  }
  // Gradient saves only through the shared panel, which speaks through SaveOverContext above.
  const gradient = readFileSync(new URL('../../src/pages/GradientGenerator.jsx', import.meta.url), 'utf8')
  assert.doesNotMatch(gradient, direct, 'GradientGenerator.jsx')
  assert.match(gradient, /<SaveShare\s/)
})
