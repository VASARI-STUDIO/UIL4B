// The kit websites' data builder (api/_lib/exportThemes/v2/brandData.js): what goes into the page that runs script.
//
// Seen to fail:
//   1. JSON ESCAPING. Break: make jsonForScript return plain JSON.stringify. The "</script>" text test fails.
//   2. HASH. Break: hash the script from RUN_OPEN's end instead of '<script>' in assemble(). The CSP hash test fails.
//   3. HOSTILE MARK. Break: let singlePath accept any attribute. The two-shape and transform logos stop being refused.
//   4. THROUGH THE ROUTE. Break: drop the cleanText call on the name in siteData. The hostile project's page holds a raw U+202E.

import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { cleanText, singlePath, jsonForScript, assemble, csp, HEX, hasKitSite } from '../../api/_lib/exportThemes/v2/brandData.js'
import { loadEngine, siteBrand } from '../../api/_lib/exportThemeRoute.js'
import { renderV2Export } from '../../api/_lib/exportThemes/v2/index.js'

test('cleanText drops control, zero-width and direction-override characters and caps the length', () => {
  assert.equal(cleanText('a‮b​c\u0000d\u2028e'), 'abcde')
  assert.equal(cleanText('x'.repeat(500), 50).length, 50)
  assert.equal(cleanText(undefined), '')
  assert.equal(cleanText({ toString: () => 'x' }), '')
  assert.equal(cleanText('  two   spaces '), 'two spaces')
})

test('jsonForScript cannot close the script tag, open a comment or break a JS string', () => {
  const out = jsonForScript({ name: '</script><!--&\u2028\u2029"\'' })
  assert.ok(!/[<>&\u2028\u2029]/.test(out))
  assert.equal(JSON.parse(out).name, '</script><!--&\u2028\u2029"\'')
})

test('only a single plain path becomes the page\'s mark; everything else is refused', () => {
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${inner}</svg>`
  assert.equal(singlePath(svg('<path fill="#123456" d="M0 0H10V10Z"/>')), 'M0 0H10V10Z')
  assert.equal(singlePath(svg('<path d="M0 0H10V10Z"/><path d="M1 1H2V2Z"/>')), null)
  assert.equal(singlePath(svg('<path d="M0 0H10V10Z"/><circle r="2"/>')), null)
  assert.equal(singlePath(svg('<path d="M0 0H10V10Z" transform="scale(2)"/>')), null)
  assert.equal(singlePath(svg('<path d="M0 0H10V10Z" stroke="#000"/>')), null)
  assert.equal(singlePath(svg('<path d="M0 0H10V10Z&quot;onload=x"/>')), null)
  assert.equal(singlePath(svg('<path d="M0 0H10V10Z" fill="url(#g)"/>')), null)
  assert.equal(singlePath(svg('<text>hi</text>')), null)
})

test('assemble writes the data into the block and a CSP whose hash is the page script\'s own', () => {
  const tpl = '<head>\n<!--CSP-->\n</head><script type="application/json" id="brand"></script>\n<script>\nconsole.log(1)\n</script>'
  const html = assemble(tpl, { name: '</script><b>' })
  const want = createHash('sha256').update('\nconsole.log(1)\n').digest('base64')
  assert.ok(html.includes(`script-src 'sha256-${want}'`))
  assert.equal(html.match(/<\/script>/g).length, 2, 'the customer\'s text did not add a closing tag')
  assert.match(csp('x'), /default-src 'none'.*img-src data:;.*font-src 'self' data:/)
  assert.throws(() => assemble('<p>no slots</p>', {}))
  assert.ok(HEX.test('#A1b2C3') && !HEX.test('#abc') && !HEX.test('red;x') && !HEX.test('#12345g'))
})

test('a hostile project\'s website zip holds no live markup from the project', async () => {
  const E = await loadEngine()
  const evil = '</script><img src=x onerror=alert(1)>"\'&‮'
  const design = {
    palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] },
    fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } },
    logo: { src: `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><path d="M0 0H9V9Z" onload="alert(1)"/></svg>').toString('base64')}` },
  }
  assert.ok(hasKitSite('38-foundry'))
  for (const theme of ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']) {
    const brand = siteBrand(E.projectToBrand({ design, projectName: evil }))
    const { files } = await renderV2Export({ theme, format: 'html', brand, design, page: '16x9', free: theme === '45-uil4b' })
    const html = files['index.html']
    assert.equal((html.match(/<script/g) || []).length, 2, `${theme}: the data block and the page's script, no more`)
    assert.ok(!html.includes('onerror=alert') && !html.includes('onload='), theme)
    assert.ok(!html.includes('‮'), theme)
    assert.match(html, /Content-Security-Policy/)
    assert.ok(Object.keys(files).some((f) => /^fonts\/.*\.woff2$/.test(f)) && files['fonts/OFL.txt'], `${theme}: fonts and their licence travel in the zip`)
    const json = /<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(html)[1]
    assert.ok(!/[<>&]/.test(json))
    const data = JSON.parse(json)
    assert.ok(data.colours.every((c) => HEX.test(c.hex)))
    assert.equal(data.free, theme === '45-uil4b')
  }
})

test('a project with no about text leaves the line out of its website data', async () => {
  const E = await loadEngine()
  const design = {
    palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] },
    fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } },
  }
  const brand = siteBrand(E.projectToBrand({ design, projectName: 'Plain Co' }))
  const { files } = await renderV2Export({ theme: '38-foundry', format: 'html', brand, design, page: '16x9', free: false })
  const json = /<script type="application\/json" id="brand">([\s\S]*?)<\/script>/.exec(files['index.html'])[1]
  assert.ok(!json.includes('own words'), 'the skeleton sentence is not shown as the about text')
  assert.equal(JSON.parse(json).about, '')
})

test('each real template, given the hostile name, writes no raw tag and keeps share finite', async () => {
  const E = await loadEngine()
  const design = {
    palette: { base: '#2F6B4F', harmony: 'auto', colors: ['#2F6B4F', '#1B1F1C', '#F4F1EA'] },
    fonts: { heading: { family: 'Young Serif', weight: 400, category: 'serif' }, body: { family: 'Commissioner', weight: 400, category: 'sans-serif' } },
  }
  for (const theme of ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']) {
    const brand = siteBrand(E.projectToBrand({ design, projectName: 'x</script><img src=x onerror=alert(1)>' }))
    const { files } = await renderV2Export({ theme, format: 'html', brand, design, page: '16x9', free: false })
    const html = files['index.html']
    assert.ok(!html.includes('<img src=x') && !html.includes('onerror=alert'), theme)
    const tpl = readFileSync(new URL(`../../api/_lib/exportThemes/fonts/v2/sites/${theme}.html`, import.meta.url), 'utf8')
    assert.ok(tpl.includes('Number.isFinite(+O(c).share)'), `${theme}: a share must be a finite number`)
    assert.ok(!/img-src[^;]*blob:/.test(html), `${theme}: no blob: images`)
  }
})
