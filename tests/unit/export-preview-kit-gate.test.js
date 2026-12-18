// The live preview serves a kit only whole (guideBook, guideSite), behind the plan gate. The single-page ids guideCover and guidePalette
// are not in the table, so every plan gets 400 unknown_page for them.
//
// MUTATION (turns the first test red): put guideCover or guidePalette back into PAGES in api/_lib/exportLivePreview.js.
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { serveExportLivePreview } from '../../api/_lib/exportLivePreview.js'
import { FREE_KIT } from '../../src/data/exportThemes.js'

mock.method(console, 'warn', () => {})
const E = await loadEngine()
const DESIGN = {
  palette: { base: '#2E7BB8', harmony: 'auto', colors: ['#2E7BB8', '#06070A', '#F2B544', '#EEF3F8'] },
  fonts: { heading: { family: 'Barlow Condensed', weight: 700, category: 'sans-serif' }, body: { family: 'Roboto', weight: 400, category: 'sans-serif' } },
}
const USERS = { 'pro-1': { subscription: { status: 'active', currentPeriodEnd: Date.now() + 86_400_000 } }, 'free-1': {} }
const PRO_KITS = ['38-foundry', '42-fieldwork', '43-daybook']

const ask = async (who, theme, page) => {
  const res = { headers: {}, setHeader(k, v) { res.headers[k] = v }, status(c) { res.code = c; return res }, json(b) { res.body = b; return res }, send(b) { res.buffer = b; return res } }
  await serveExportLivePreview({ headers: { authorization: `Bearer ${who}` }, body: { theme, page, brand: { name: 'Tide', design: DESIGN } } }, res, {
    verifyIdToken: async () => ({ uid: who === 'pro' ? 'pro-1' : 'free-1' }), readUser: async (uid) => USERS[uid],
    consume: async () => ({ allowed: true }), engine: E,
  })
  return res
}
const noPage = (res) => !JSON.stringify(res.body ?? '').includes('class="pg"') && !('html' in (res.body || {}))

test('the single-page ids are gone for everyone: 400 unknown_page, no html, for Free and Pro', async () => {
  for (const theme of PRO_KITS) {
    for (const page of ['guideCover', 'guidePalette']) {
      for (const who of ['free', 'pro']) {
        const res = await ask(who, theme, page)
        assert.equal(res.code, 400, `${who} ${theme} ${page}`)
        assert.equal(res.body.code, 'unknown_page', `${who} ${theme} ${page}`)
        assert.ok(noPage(res), `${who} ${theme} ${page} carries no page`)
      }
    }
  }
})

test('the free kit still previews for Free (its book, with the credit); Pro gets every kit clean', async () => {
  const free = await ask('free', FREE_KIT, 'guideBook')
  assert.equal(free.code, 200)
  assert.match(free.body.html, /Made with UI L4B/i)
  for (const theme of [FREE_KIT, ...PRO_KITS]) {
    const res = await ask('pro', theme, 'guideBook')
    assert.equal(res.code, 200, theme)
    assert.ok(res.body.html.includes('class="pg"') || /<section\b[^>]*\bclass="[^"]*\bpg\b/.test(res.body.html), `${theme} draws pages`)
    assert.ok(!res.body.html.includes('data-uil4b-mark'), `${theme} is unmarked for Pro`)
  }
})

test('guideBook and guideSite stay refused for Free on a Pro kit', async () => {
  for (const theme of PRO_KITS) {
    for (const page of ['guideBook', 'guideSite']) {
      const res = await ask('free', theme, page)
      assert.equal(res.code, 403, `${theme} ${page}`)
      assert.equal(res.body.code, 'pro_required')
      assert.ok(noPage(res))
    }
  }
})
