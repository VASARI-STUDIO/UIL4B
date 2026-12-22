// A logo in one flat colour is drawn by a kit's website in whatever colour the ground needs. A logo kept as a picture stands on a plate.
//
// MUTATIONS (each turns the tests named red):
//   1. flatLogo.js accepts a second colour (drop the `colour !== fill` check)          -> "anything flattening would change is refused"
//   2. flatLogo.js moves relative points as well as absolute ones                      -> "a one-colour logo becomes one path"
//   3. brandData.js markOf goes back to one bare <path> only                           -> "a white logo in a group is drawn"
//   4. brandData.js looks a colour's job up by its key alone                           -> "every colour on the website says its own job"
//   5. logo.js cuts white out of an all-white logo again (drop `!allWhite(svg)`)      -> "a white logo is on the pages of every kit"
import test from 'node:test'
import assert from 'node:assert/strict'
import { flatLogo, readPath } from '../../api/_lib/exportThemes/v2/flatLogo.js'
import { renderV2Export } from '../../api/_lib/exportThemes/v2/index.js'
import { allWhite } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/logo.js'
import { loadEngine, renderThemeKitPage } from '../../api/_lib/exportThemeRoute.js'

const KITS = ['45-uil4b', '38-foundry', '42-fieldwork', '43-daybook']
const svg = (inner, root = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"${root}>${inner}</svg>`
const d = (inner, root) => flatLogo(svg(inner, root))?.d ?? null

test('a one-colour logo becomes one path', () => {
  assert.equal(d('<path fill="#123456" d="M0 0H10V10Z"/>'), 'M0 0H10V10Z')
  assert.equal(d('<title>A &gt; B</title><g fill="#fff" transform="translate(5 5)"><path d="M0 0h10v10z"/><path d="M20 0H30V10Z"/></g>'), 'M5 5h10v10zM25 5H35V15Z', 'the shift moves places, not steps')
  assert.equal(d('<g transform="translate(1,2) scale(2)"><path d="M1 1a1 1 0 01.5.5"/></g>'), 'M3 4a2 2 0 0 1 1 1')
  assert.equal(d('<rect x="1" y="1" width="4" height="4"/>'), 'M1 1H5V5H1Z')
  assert.ok(d('<circle cx="5" cy="5" r="2" fill="white"/><rect width="2" height="2" fill="#FFF"/>'), 'white is one colour, however it is written')
  assert.equal(flatLogo(svg('<path d="M0 0H10V10Z"/>')).nz, true)
  assert.equal(flatLogo(svg('<path fill-rule="evenodd" d="M0 0H10V10Z"/>')).nz, false)
  assert.equal(readPath('10 10L1 1'), null)
})

test('anything flattening would change is refused, and so is anything hostile', () => {
  const cases = {
    'two colours': '<path fill="#fff" d="M0 0H10V10Z"/><path fill="#f00" d="M1 1H2V2Z"/>',
    'shapes drawn opposite ways': '<path d="M0 0H10V10H0Z"/><path d="M1 1V5H5V1Z"/>',
    'a turn': '<path d="M0 0H10V10Z" transform="rotate(9)"/>',
    'an uneven stretch': '<path d="M0 0H10V10Z" transform="scale(2 1)"/>',
    'a stroke': '<path d="M0 0H10V10Z" stroke="#000"/>',
    'see-through': '<path d="M0 0H10V10Z" fill-opacity=".5"/>',
    'a style': '<path d="M0 0H10V10Z" style="fill:red"/>',
    'a gradient': '<path d="M0 0H10V10Z" fill="url(#g)"/>',
    'no fill': '<path d="M0 0H10V10Z" fill="none"/>',
    'not path data': '<path d="M0 0H10V10Z&quot;onload=x"/>',
    'an event': '<path d="M0 0H10V10Z" onload="x"/>',
    text: '<text>hi</text>',
    'a picture': '<image href="x"/>',
    reuse: '<defs><path d="M0 0H1Z"/></defs>',
    nothing: '',
  }
  for (const [why, inner] of Object.entries(cases)) assert.equal(d(inner), null, why)
  assert.equal(d('<path d="M0 0H10V10Z"/>', ' stroke="#000"'), null, 'a stroke on the whole drawing')
})

const LOGO = svg('<g fill="#FFFFFF" transform="translate(1 1)"><path d="M0 0H3V3Z"/><path d="M4 0H7V3Z"/></g>')
const design = {
  palette: { base: '#2B63EB', harmony: 'auto', colors: ['#2B63EB', '#0F0F10', '#F5F5F2', '#FFFFFF', '#1E40AF'] },
  logo: { src: `data:image/svg+xml;base64,${Buffer.from(LOGO).toString('base64')}` },
}
const E = await loadEngine()
const siteData = async (theme) => {
  const brand = E.projectToBrand({ design, projectName: 'Probe' })
  const { files } = await renderV2Export({ theme, format: 'html', brand, design, page: '16x9', free: theme === '45-uil4b' })
  return JSON.parse(files['index.html'].split('id="brand">')[1].split('</script>')[0])
}

test('a white logo in a group is drawn by every kit\'s website, not shown as a picture on white', async () => {
  for (const theme of KITS) {
    const { mark } = await siteData(theme)
    assert.ok(mark.d && !mark.img, theme)
  }
})

test('every colour on the website says its own job', async () => {
  for (const theme of KITS) {
    const { colours } = await siteData(theme)
    assert.equal(colours.find((c) => c.hex === '#2B63EB').job, 'Buttons, links and the one thing to do next.', theme)
    assert.equal(new Set(colours.map((c) => c.job)).size, 5, `${theme}: five colours, five jobs`)
  }
})

test('white is the colour of an all-white logo, and a hole in any other', () => {
  const white = [LOGO, svg('<path fill="white" d="M0 0H1V1Z"/>'), svg('<path d="M0 0H1V1Z"/>', ' fill="#FFF"'), svg('<style>.a{fill:#fff}</style><path class="a" d="M0 0H1V1Z"/>'),
    svg('<path style="fill:none;stroke:#fff" d="M0 0H1V1Z"/>'), svg('<rect width="5" height="5" fill="none"/><path fill="#FEFEFE" d="M0 0H1V1Z"/>')]
  for (const s of white) assert.equal(allWhite(s), true, s)
  const holes = [svg('<path d="M0 0H9V9Z"/><path fill="#fff" d="M0 0H1V1Z"/>'), svg('<circle r="5" fill="#2B63EB"/><path fill="#fff" d="M0 0H1V1Z"/>'), svg('<g fill="#fff"><path d="M0 0H1V1Z"/></g><path d="M0 0H1V1Z"/>'), svg('')]
  for (const s of holes) assert.equal(allWhite(s), false, s)
})

test('a white logo is on the pages of every kit, not cut out of itself', async () => {
  for (const theme of KITS) {
    const { html } = await renderThemeKitPage({ theme, pageId: 'cover', design, projectName: 'Probe', free: false }, E)
    assert.ok(html.includes('M0 0H3V3Z'), `${theme}: the logo is drawn`)
    assert.ok(!html.includes('-cut"'), `${theme}: nothing is cut out of it`)
  }
})
