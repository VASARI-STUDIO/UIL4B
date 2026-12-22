// The heading a visitor sees before the app loads is the one the loaded page
// shows, on every prerendered page. The early one is read from the written file
// (`<route>/index.html`, asked for by name so a preview server's single-page
// fallback cannot answer for it).
//
// To see this fail: change one heading in scripts/shell-copy.mjs and rebuild.
import { test, expect } from './base.js'
import { go } from './helpers.js'
import { prerenderRoutes } from '../../scripts/route-matrix.mjs'

const decode = (s) => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#(?:39|x27);/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

for (const route of prerenderRoutes()) {
  test(`${route}: the early heading matches the loaded one`, async ({ page, request }) => {
    const file = route === '/' ? '/index.html' : `${route}/index.html`
    const html = await (await request.get(file)).text()
    const root = html.slice(html.indexOf('<div id="root">'), html.indexOf('<noscript>'))
    const early = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(root)
    expect(early, 'an early heading').not.toBeNull()
    await go(page, route)
    await expect(page.locator('#root h1:not(.boot-h1)').first()).toHaveText(decode(early[1]))
  })
}
