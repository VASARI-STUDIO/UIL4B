// The brands inside previews and sample pages are labelled "Branding project" with sample content.
// No visible line calls them made up, fictional or a concept brand, and none claims a client.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const ROOT = new URL('../../', import.meta.url)
const read = (file) => readFileSync(new URL(file, ROOT), 'utf8')
const under = (dir, ext) => readdirSync(new URL(dir, ROOT), { recursive: true })
  .map((f) => dir + String(f).replace(/\\/g, '/')).filter((f) => ext.test(f))
const visible = (src) => src.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')

const RULED_OUT = /made[- ]up (?!of\b)|(?:brand|every brand here) is made up|\bfiction(?:al)?\b|\bfictitious\b|\bimaginary\b|concept (?:brand|project)|\bour client\b/i

const FILES = [
  ...under('src/components/tool-previews/', /\.jsx?$/),
  ...under('src/components/palette/', /\.jsx?$/),
  ...under('src/components/home/', /\.jsx?$/),
  ...under('public/previews/', /\.html$/),
]

test('no preview or sample page calls its brand made up, fictional or a concept brand', () => {
  assert.ok(FILES.length > 60, `only ${FILES.length} files found, so this proves little`)
  // Mutation: put "Kettlebird is a made-up brand." back in PalettePreviewDialog.jsx.
  const bad = FILES.filter((f) => RULED_OUT.test(visible(read(f))))
  assert.deepEqual(bad, [])
})

test('the Palette, Contrast and Type Scale previews carry the approved label', () => {
  assert.match(read('src/components/palette/PalettePreviewDialog.jsx'), /'Branding project: Kettlebird\. Sample content\.'/)
  for (const f of ['contrast/ContrastPreviewDialog.jsx', 'type-scale/TypeScalePreviewDialog.jsx']) {
    assert.match(read(`src/components/tool-previews/${f}`), /'Branding projects\. Sample content\.'/, f)
  }
  const notes = [...read('src/components/tool-previews/palette/scenes.jsx').matchAll(/note: '([^']+)'/g)].map((m) => m[1])
  assert.ok(notes.length >= 4)
  for (const n of notes) assert.match(n, /^Branding project: .+\. Sample content\.$/)
})
