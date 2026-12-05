import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

// Site copy names the export mark one way across every page that sells or explains it. The site sources below are held to
// one spelling of the mark among themselves.
const SOURCES = [
  'src/components/PillNav.jsx',
  'src/components/spectrum/spectrumFacts.js',
  'src/config/planFacts.js',
  'src/pages/Pricing.jsx',
  'src/pages/PaletteBuilder.jsx',
  'src/locales/en.json',
  'src/locales/en-US.json',
  'src/utils/appBundle.js',
  'src/utils/designTokens.js',
  'src/utils/exportBuilder.js',
  'src/utils/styleGuideExport.js',
  'src/utils/styleGuideRaster.js',
  'src/utils/tailwindTheme.js',
  'src/utils/uiKitExport.js',
]

for (const file of SOURCES) {
  test(`${file} spells the mark "Made with UIL4B"`, () => {
    const src = readFileSync(file, 'utf8')
    // "Made with UI L4B's own tools" is a heading that names the product, not the mark
    assert.doesNotMatch(src, /(Made|Built) with UI L4B(?!['’]s own)/, 'the mark is spelt without the space')
    assert.doesNotMatch(src, /UI L4B (line|mark)/, 'the mark is named without the space')
  })
}

// The server-drawn documents (the design system book and every export theme) print the product name with the space.
const jsUnder = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = join(dir, d.name)
  if (d.isDirectory()) return jsUnder(p)
  return /\.m?js$/.test(d.name) ? [p] : []
})
const PRINTED = ['api/_lib/bookPages.js', 'api/_lib/exportThemeRoute.js', 'api/_lib/exportLivePreview.js', ...jsUnder('api/_lib/exportThemes')]

test('the server-drawn documents print "Made with UI L4B", never the run-together spelling', () => {
  const runTogether = PRINTED.filter((f) => /Made with(?:<[^>]*>|[\s,'"])*UIL4B/i.test(readFileSync(f, 'utf8')))
  assert.deepEqual(runTogether, [])
  for (const f of ['api/_lib/bookPages.js', 'api/_lib/exportThemeRoute.js', 'api/_lib/exportThemes/v2/index.js']) {
    assert.match(readFileSync(f, 'utf8'), /Made with UI L4B/, f)
  }
})
