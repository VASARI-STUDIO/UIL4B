// The header's sheet replaces older rules of equal weight in global.css, so it has to follow it
// in the same entry. Imported from a component, it lands before global.css in the live build only.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]))

test('nav-bar.css is imported once, by main.jsx, straight after global.css', () => {
  const by = files('src').filter((f) => /\.jsx?$/.test(f) && /import\s+['"][^'"]*nav-bar\.css['"]/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f))
  assert.deepEqual(by, ['main.jsx'])
  const sheets = [...fs.readFileSync('src/main.jsx', 'utf8').matchAll(/import\s+['"]\.\/styles\/([^'"]+)['"]/g)].map((m) => m[1])
  assert.equal(sheets.indexOf('nav-bar.css'), sheets.indexOf('global.css') + 1)
})
