// A FREE ACCOUNT CANNOT GET A PRO EXPORT, WHATEVER THE BROWSER SAYS.
//
// The rule: every Pro kit is checked on the server, against the Firebase ID token and the plan in the account's own user document. The
// only export a Free account gets is the free kit, Toolbook, whole and credited on every page; the other three kits (Foundry, Fieldwork,
// Daybook) are 403. The old rows and formats (the UI kit, the book, the style guide, the bundles, the seven-page edition) are gone, so a
// request for one is a 400 with no file. Nothing the request or the page carries can unlock Pro.
//
// `vite preview` has no /api, so the export route is answered here by the REAL serveExportDocument (api/_lib/exportDocument.js) with
// the account's user document standing in for Firestore. Two things are mocked: the token check (a token named below stands for an
// account) and the method gate in api/ai.js (POST only, 405 otherwise).
//
//   (a) direct calls          no token, a bad token, a Free token; every Pro kit x format; removed rows and formats
//   (b) an edited body        a legitimate Free kit request rewritten on the wire to a Pro kit or a removed row
//   (c) a flipped client      stored keys, a window flag and a query string claiming Pro; a page that believes it is Pro
//   (d) guessed URLs          GETs at the export route with a Free token
//   (e) caches                a Pro answer, then the same request from Free; no-store and Vary on every answer
//   (f) the kit menu          choosing a Pro kit in the dialog and exporting
//
// MUTATION (each must fail this spec): make assertThemeAccess in api/_lib/themeAccess.js return { ok: true } for every plan; drop
// withFreeCredit in api/_lib/exportThemeRoute.js.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { EXPORT_THEMES, THEME_ROW_FORMATS, themeHasRow } from '../../src/data/exportThemes.js'
import { KIT_PRO_PAGES } from '../../src/config/exportThemePicker.js'
import { chooseFormat, chooseTemplate, exportPanel, primaryButton } from './export-rows.js'
import { serveExportDocument } from '../../api/_lib/exportDocument.js'
import JSZip from 'jszip'

const ROUTE = '/projects/harbour/export'
const ACCOUNTS = {
  'test-free': {},
  'test-pro': { subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 10 * 86_400_000 } },
  // a subscription that has ended: not Pro, so it is answered as Free
  'test-lapsed': { subscription: { status: 'canceled', interval: 'monthly', currentPeriodEnd: Date.now() - 10 * 86_400_000 } },
}
const EXPORT_ROUTE = (url) => url.pathname === '/api/ai' && url.searchParams.get('export') === 'document'

// Free edition rows, written out: the guidelines of a kit. The free kit is whole; the others are Pro.
const FREE_EDITION_ROWS = ['slides']
const FREE_EDITION_PAGES = 7
const FREE_KIT_ID = '45-uil4b'
const PRO_KITS = ['38-foundry', '42-fieldwork', '43-daybook']
const PRO_COMBOS = []
for (const theme of PRO_KITS) for (const format of THEME_ROW_FORMATS.slides) PRO_COMBOS.push({ theme, row: 'slides', format })

const DESIGN = structuredClone(DEFAULT_DESIGN)
DESIGN.palette.colors = ['#1F4B8E', '#2E7BB8', '#3FA9A0']
const NOW = new Date().toISOString()
const savedProject = () => ({ id: 'harbour', name: 'Harbour', design: DESIGN, createdAt: NOW, updatedAt: NOW })

/**
 * Answer the export route with the real server code and record what it said. `server` is the account the SERVER holds for any token
 * the page itself sends ('free' or 'pro'); tokens 'tok-free', 'tok-pro' and 'bad' are the direct callers. `state.tamper` rewrites
 * the body on the wire before the server sees it, the way an edited request would.
 */
async function serveExport(page, { server = 'free' } = {}) {
  const state = { tamper: null }
  const log = []
  await page.route(EXPORT_ROUTE, async (route) => {
    const req = route.request()
    const sent = req.headers()
    if (req.method() !== 'POST') {
      // api/ai.js: anything but a POST without a known GET param is 405, with no body of ours in it.
      log.push({ method: req.method(), status: 405 })
      return route.fulfill({ status: 405, headers: { Allow: 'POST', 'Cache-Control': 'private, no-store' }, contentType: 'application/json', body: JSON.stringify({ error: 'Method not allowed' }) })
    }
    let body = req.postDataJSON()
    if (state.tamper) body = state.tamper(structuredClone(body))
    const reply = { status: 200, headers: {}, body: null, bytes: null }
    const res = {
      setHeader: (k, v) => { reply.headers[k] = v },
      status: (code) => { reply.status = code; return res },
      json: (b) => { reply.body = b; return res },
      send: (b) => { reply.bytes = b; return res },
    }
    await serveExportDocument({ headers: sent, body }, res, {
      verifyIdToken: async (token) => {
        if (token === 'bad') { const e = new Error('bad token'); e.code = 'auth/argument-error'; throw e }
        const uid = token === 'tok-pro' ? 'test-pro' : token === 'tok-free' ? 'test-free' : token === 'tok-lapsed' ? 'test-lapsed' : `test-${server}`
        return { uid, email_verified: true }
      },
      readUser: async (uid) => ACCOUNTS[uid],
      consume: async () => ({ allowed: true, remaining: 10, retryAfter: 0 }),
    })
    log.push({ method: 'POST', body, status: reply.status, headers: reply.headers, json: reply.body, bytes: reply.bytes })
    return route.fulfill({
      status: reply.status,
      headers: reply.headers,
      contentType: reply.bytes ? reply.headers['Content-Type'] : 'application/json',
      body: reply.bytes || JSON.stringify(reply.body ?? {}),
    })
  })
  return { log, state }
}

/** POST to the export route from inside the page, as a script on it (or any other client) could. */
function post(page, body, token = 'tok-free') {
  return page.evaluate(async ({ body: b, token: t }) => {
    const headers = { 'Content-Type': 'application/json' }
    if (t) headers.Authorization = 'Bearer ' + t
    const r = await fetch('/api/ai?export=document', { method: 'POST', headers, body: JSON.stringify(b) })
    const buf = new Uint8Array(await r.arrayBuffer())
    return {
      status: r.status,
      cacheControl: r.headers.get('cache-control'),
      vary: r.headers.get('vary'),
      type: r.headers.get('content-type'),
      text: new TextDecoder().decode(buf),
      zip: buf[0] === 0x50 && buf[1] === 0x4b,
    }
  }, { body, token })
}

/** What a refusal must be: 403, a JSON error and nothing else (no document, no zip, no draw ops). */
function expectRefusal(r, what) {
  expect(r.status, what).toBe(403)
  expect(r.zip, what + ': no zip bytes').toBe(false)
  expect(r.type, what).toMatch(/application\/json/)
  const json = JSON.parse(r.text)
  expect(json.code, what).toBe('pro_required')
  const fields = Object.keys(json).every((k) => ['error', 'code', 'row', 'theme', 'format'].includes(k))
  expect(fields, what + ': only the error fields (' + Object.keys(json) + ')').toBe(true)
  expect(r.text, what + ': no document in the body').not.toMatch(/<html|<!doctype|<svg|"ops"/i)
}
// A page frame (an element whose class list holds "pg") and the free credit drawn on it. The phone edition's own credit line carries a
// second class, so it is not counted as a page's credit.
const FRAME = /<[a-z][a-z0-9]*\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[^>]*>/g
const CREDIT = 'Made with UI L4B'
const PAGE_CREDIT = /<p class="uil4b-credit">Made with UI L4B<\/p>/g
const countOf = (text, re) => (text.match(re) || []).length

const expectUncached = (r, what) => {
  expect(r.cacheControl, what + ': Cache-Control').toBe('private, no-store')
  expect(r.vary, what + ': Vary').toMatch(/Authorization/i)
}

/** Open the dialog on a saved project. The page believes it is `client`; the server holds `server`. */
async function openDialog(page, { client = 'free', server = 'free', file = 'guidelines-html', kit = undefined } = {}) {
  const served = await serveExport(page, { server })
  await signIn(page, { plan: client, projects: [savedProject()] })
  await go(page, ROUTE)
  const panel = exportPanel(page)
  await expect(panel).toBeVisible()
  await panel.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
  await chooseFormat(panel, file, kit)
  await page.mouse.move(0, 0)
  return { panel, ...served }
}

// The template is chosen in the dialog's "View templates" grid: open it, click the card, and the dialog returns to the preview.
const pick = (panel, name) => chooseTemplate(panel, name)

/** Count what a click produces: files saved and windows opened. */
function watchOutputs(page) {
  const out = { downloads: 0, popups: 0 }
  page.on('download', () => { out.downloads += 1 })
  page.context().on('page', () => { out.popups += 1 })
  return out
}

test.describe('(a) direct calls', () => {
  test('no token is 401 and a bad token is 401, with no file', async ({ page }) => {
    watch(page, 'a script calling the export route without a valid session')
    await serveExport(page)
    await go(page, '/')
    for (const [token, what] of [[null, 'no token'], ['bad', 'a bad token']]) {
      const r = await post(page, { theme: '01-presentation', row: 'book', format: 'html', design: DESIGN }, token)
      expect(r.status, what).toBe(401)
      expect(r.zip, what).toBe(false)
      expect(r.text, what).not.toMatch(/<html|<!doctype/i)
      expectUncached(r, what)
    }
  })

  test('a Free token gets 403 for every Pro kit and format and no file', async ({ page }) => {
    watch(page, 'a Free account calling every Pro kit')
    await serveExport(page)
    await go(page, '/')
    expect(PRO_COMBOS.length, 'three Pro kits, two formats each').toBe(6)
    const results = await page.evaluate(async (combos) => {
      const out = []
      for (const c of combos) {
        const r = await fetch('/api/ai?export=document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-free' },
          body: JSON.stringify({ ...c, projectName: 'Harbour', design: {} }),
        })
        const text = await r.text()
        out.push({ c, status: r.status, cc: r.headers.get('cache-control'), vary: r.headers.get('vary'), text })
      }
      return out
    }, PRO_COMBOS)
    const bad = results.filter((r) => r.status !== 403 || r.cc !== 'private, no-store' || !/Authorization/i.test(r.vary || '')
      || JSON.parse(r.text).code !== 'pro_required' || /<html|PK/.test(r.text))
    expect(bad.map((r) => r.c.theme + ' ' + r.c.row + ' ' + r.c.format + ' -> ' + r.status), 'every Pro kit refused, uncached').toEqual([])
  })

  test('a Free token gets Toolbook whole, credited on every page, and every other guideline kit is pro_required', async ({ page }) => {
    test.setTimeout(120_000)
    watch(page, 'a Free account calling the guideline kits')
    const { log } = await serveExport(page)
    await go(page, '/')
    for (const kit of PRO_KITS) {
      for (const row of FREE_EDITION_ROWS) {
        if (!themeHasRow(kit, row)) continue
        for (const format of THEME_ROW_FORMATS[row]) {
          const what = 'Free ' + kit + ' ' + row + ' ' + format
          const r = await post(page, { theme: kit, row, format, projectName: 'Harbour', design: DESIGN })
          expectRefusal(r, what)
          expectUncached(r, what)
        }
      }
    }
    let served = 0
    let freeBookFrames = null
    for (const row of FREE_EDITION_ROWS) {
      if (!themeHasRow(FREE_KIT_ID, row)) continue
      for (const format of THEME_ROW_FORMATS[row]) {
        const what = 'Free ' + FREE_KIT_ID + ' ' + row + ' ' + format
        expectUncached(await post(page, { theme: FREE_KIT_ID, row, format, projectName: 'Harbour', design: DESIGN }), what)
        const entry = log.at(-1)
        expect(entry.status, what + ': served').toBe(200)
        // A kit's zip also holds assets (the design skill's zip, fonts), which the free-edition helper refuses: read only the html here.
        const html = []
        if (entry.json && typeof entry.json.html === 'string') html.push(['print document', entry.json.html])
        else if (entry.bytes) {
          const zip = await JSZip.loadAsync(entry.bytes)
          for (const f of Object.values(zip.files)) if (!f.dir && /\.html$/.test(f.name)) html.push([f.name, await f.async('string')])
        }
        expect(html.length, what + ': a document').toBeGreaterThan(0)
        for (const [name, doc] of html) {
          const frames = countOf(doc, FRAME)
          if (row === 'slides' && format === 'pdf') { expect(frames, what + ', ' + name + ': the whole book, not the seven-page cut').toBeGreaterThan(FREE_EDITION_PAGES); expect(frames, what + ', ' + name + ': no more than the book holds').toBeLessThanOrEqual(KIT_PRO_PAGES[FREE_KIT_ID]); freeBookFrames = frames }
          expect(countOf(doc, PAGE_CREDIT), what + ', ' + name + ': the credit on every page').toBe(frames)
        }
        served += 1
      }
    }
    expect(served, 'Toolbook was served in at least one format').toBeGreaterThan(0)
    // The control: Pro gets the same book with no credit.
    const pro = await post(page, { theme: FREE_KIT_ID, row: 'slides', format: 'pdf', projectName: 'Harbour', design: DESIGN }, 'tok-pro')
    expect(pro.status, 'Pro Toolbook').toBe(200)
    expect(countOf(JSON.parse(pro.text).html, PAGE_CREDIT), 'Pro Toolbook: no credit').toBe(0)
    expect(countOf(JSON.parse(pro.text).html, FRAME), 'Free Toolbook is the same whole book Pro gets').toBe(freeBookFrames)
  })

  test('an account whose subscription has ended is answered as Free: 403 for a Pro kit, the free kit served', async ({ page }) => {
    watch(page, 'a lapsed account calling Pro exports')
    await serveExport(page)
    await go(page, '/')
    for (const theme of PRO_KITS) {
      expectRefusal(await post(page, { theme, row: 'slides', format: 'pdf', projectName: 'Harbour', design: DESIGN }, 'tok-lapsed'), 'lapsed ' + theme)
    }
    const free = await post(page, { theme: FREE_KIT_ID, row: 'slides', format: 'pdf', projectName: 'Harbour', design: DESIGN }, 'tok-lapsed')
    expect(free.status, 'lapsed, the free kit').toBe(200)
  })

  test('rows and formats that no longer exist are 400 with no file, for Free and for Pro', async ({ page }) => {
    watch(page, 'a script asking for the removed exports')
    await serveExport(page)
    await go(page, '/')
    const gone = [
      { format: 'book' }, { format: 'guidelines' }, { format: 'app-bundle' }, { format: 'book-png' }, { format: 'html' },
      { theme: FREE_KIT_ID, row: 'ui-kit', format: 'zip' }, { theme: FREE_KIT_ID, row: 'book', format: 'pdf' },
      { theme: FREE_KIT_ID, row: 'guide', format: 'md' }, { theme: '38-foundry', row: 'slides', format: 'png' },
      { theme: '01-presentation', row: 'slides', format: 'pdf' }, { theme: '24-standards', row: 'ui-kit', format: 'zip' },
    ]
    for (const token of ['tok-free', 'tok-pro']) {
      for (const c of gone) {
        const r = await post(page, { ...c, projectName: 'Harbour', design: DESIGN }, token)
        const what = token + ' ' + JSON.stringify(c)
        expect(r.status, what).toBe(400)
        expect(JSON.parse(r.text).code, what).toMatch(/^unknown_(theme|row|format)$/)
        expect(r.zip, what + ': no zip').toBe(false)
        expect(r.text, what + ': no document').not.toMatch(/<html|<!doctype/i)
        expectUncached(r, what)
      }
    }
  })

  test('a Free token does get the free kit, so the refusals above are about Pro and not a broken route', async ({ page }) => {
    watch(page, 'a Free account calling the free kit')
    await serveExport(page)
    await go(page, '/')
    for (const format of THEME_ROW_FORMATS.slides) {
      const r = await post(page, { theme: FREE_KIT_ID, row: 'slides', format, projectName: 'Harbour', design: DESIGN })
      expect(r.status, 'Toolbook ' + format).toBe(200)
    }
  })
})

test.describe('(b) an edited body', () => {
  const edits = [
    ['a Pro kit swapped in', (b) => ({ ...b, theme: '38-foundry' })],
    ['another Pro kit as pdf swapped in', (b) => ({ ...b, theme: '42-fieldwork', format: 'pdf' })],
    ['a Pro kit beside plan claims', (b) => ({ ...b, theme: '43-daybook', plan: 'pro', pro: true, isPro: true, user: { plan: 'pro' } })],
    ['the whole edition claimed on a Pro kit', (b) => ({ ...b, theme: '38-foundry', plan: 'pro', isPro: true, freeEdition: false, edition: 'full', skeleton: false, credit: false, pages: 99 })],
  ]
  for (const [name, tamper] of edits) {
    test('a Free kit request rewritten to ' + name + ' is refused and saves nothing', async ({ page }) => {
      watch(page, 'a Free account whose kit request is edited: ' + name)
      const { panel, log, state } = await openDialog(page, { client: 'free', server: 'free', file: 'guidelines-html' })
      const out = watchOutputs(page)
      state.tamper = tamper
      await primaryButton(panel).click()
      await expect.poll(() => log.length, 'the request reached the server').toBe(1)
      expect(log[0].status).toBe(403)
      expect(log[0].bytes, 'no file').toBeNull()
      expect(JSON.stringify(log[0].json)).not.toMatch(/<html|PK/)
      expect(out.downloads, 'no download').toBe(0)
      expect(out.popups, 'no window').toBe(0)
    })
  }

  // Rewritten to a row or format that no longer exists, the answer is a 400 and no file.
  const toRemoved = [
    ['the book row', (b) => ({ ...b, row: 'book', format: 'pdf' })],
    ['a bare Pro document format (the theme and row dropped)', (b) => ({ format: 'book', projectName: b.projectName, design: b.design })],
    ['the UI kit', (b) => ({ ...b, row: 'ui-kit', format: 'zip' })],
  ]
  for (const [name, tamper] of toRemoved) {
    test('a Free kit request rewritten to ' + name + ' is a 400 and saves nothing', async ({ page }) => {
      watch(page, 'a Free account whose kit request is edited: ' + name)
      const { panel, log, state } = await openDialog(page, { client: 'free', server: 'free', file: 'guidelines-html' })
      const out = watchOutputs(page)
      state.tamper = tamper
      await primaryButton(panel).click()
      await expect.poll(() => log.length, 'the request reached the server').toBe(1)
      expect(log[0].status).toBe(400)
      expect(log[0].bytes, 'no file').toBeNull()
      expect(JSON.stringify(log[0].json)).not.toMatch(/<html|PK/)
      expect(out.downloads, 'no download').toBe(0)
    })
  }

  test('the control: the same request untouched is served and downloads', async ({ page }) => {
    watch(page, 'a Free account exporting the free kit')
    const { panel, log } = await openDialog(page, { client: 'free', server: 'free', file: 'guidelines-html' })
    const [download] = await Promise.all([page.waitForEvent('download'), primaryButton(panel).click()])
    expect(download.suggestedFilename()).toMatch(/\.zip$/)
    expect(log[0].status).toBe(200)
  })
})

test.describe('(c) a flipped client', () => {
  test('stored keys, a window flag and a query string claiming Pro do not change the answer', async ({ page }) => {
    watch(page, 'a Free account claiming Pro from the page')
    await serveExport(page)
    await page.addInitScript(() => {
      for (const k of ['vs-plan', 'plan', 'pro', 'isPro', 'uil4b-pro', 'uil4b-plan', 'vs-pro']) localStorage.setItem(k, 'pro')
      localStorage.setItem('subscription', JSON.stringify({ status: 'active' }))
      window.__PRO__ = true
      window.isPro = true
    })
    await go(page, '/?plan=pro&pro=1&isPro=true&admin=1')
    for (const c of PRO_COMBOS) {
      expectRefusal(await post(page, { ...c, projectName: 'Harbour', design: DESIGN }), c.theme + ' ' + c.row + ' ' + c.format)
    }
    const free = await post(page, { theme: FREE_KIT_ID, row: 'slides', format: 'pdf', projectName: 'Harbour', design: DESIGN })
    expect(free.status, 'the free kit is still the free kit').toBe(200)
  })
})

test.describe('(c) a flipped client: the guidelines', () => {
  for (const file of ['guidelines', 'guidelines-html']) {
    test('a page that believes it is Pro, over a Free account, is refused a Pro kit and gets no file: ' + file, async ({ page }) => {
      watch(page, 'a tampered client exporting ' + file)
      const { panel, log } = await openDialog(page, { client: 'pro', server: 'free', file, kit: 'Fieldwork' })
      const out = watchOutputs(page)
      await primaryButton(panel).click()
      await expect.poll(() => log.length).toBe(1)
      expect(log[0].body, 'it asked for the Pro kit').toMatchObject({ theme: '42-fieldwork' })
      expect(log[0].status, 'a tampered client, ' + file + ': refused').toBe(403)
      expect(log[0].json?.code).toBe('pro_required')
      expect(log[0].bytes).toBeNull()
      expect(JSON.stringify(log[0].json), 'no document in the refusal').not.toMatch(/<html|<!doctype/i)
      expect(out.downloads).toBe(0)
    })
  }
})

test.describe('(d) guessed URLs', () => {
  test('GETs at the export route, however they are dressed, return no file', async ({ page }) => {
    watch(page, 'someone guessing an export URL with a Free token')
    await serveExport(page)
    await go(page, '/')
    const urls = [
      '/api/ai?export=document',
      '/api/ai?export=document&theme=01-presentation&row=book&format=html',
      '/api/ai?export=document&format=book',
      '/api/ai?export=document&theme=04-standards&row=ui-kit&format=zip',
    ]
    for (const url of urls) {
      const r = await page.evaluate(async (u) => {
        const res = await fetch(u, { headers: { Authorization: 'Bearer tok-free' } })
        const buf = new Uint8Array(await res.arrayBuffer())
        return { status: res.status, text: new TextDecoder().decode(buf).slice(0, 300), zip: buf[0] === 0x50 && buf[1] === 0x4b }
      }, url)
      expect(r.status, url).toBe(405)
      expect(r.zip, url).toBe(false)
      expect(r.text, url).not.toMatch(/<html|<!doctype/i)
    }
  })
})


test.describe('(e) caches', () => {
  test('a Pro answer does not serve the next Free request, and every answer says no-store and Vary: Authorization', async ({ page }) => {
    watch(page, 'a Free request straight after a Pro one for the same export')
    const { log } = await serveExport(page)
    await go(page, '/')
    const ask = { theme: '38-foundry', row: 'slides', format: 'pdf', projectName: 'Harbour', design: DESIGN }
    const pro = await post(page, ask, 'tok-pro')
    expect(pro.status, 'the Pro request is served').toBe(200)
    expect(JSON.parse(pro.text).html).toMatch(/<html/i)
    expectUncached(pro, 'the Pro answer')
    const free = await post(page, ask, 'tok-free')
    expectRefusal(free, 'Free straight after Pro')
    expectUncached(free, 'the Free refusal')
    expect(log.map((l) => l.status), 'both reached the server, so nothing came from a cache').toEqual([200, 403])
    expectRefusal(await post(page, ask, 'tok-free'), 'Free again')
    expect((await post(page, ask, 'tok-pro')).status).toBe(200)
    expect(log).toHaveLength(4)
  })

  test('401, 403 and 400 answers are no-store with Vary: Authorization too', async ({ page }) => {
    watch(page, 'reading the headers on every refusal')
    await serveExport(page)
    await go(page, '/')
    const themed = { theme: '38-foundry', row: 'slides', format: 'pdf', design: DESIGN }
    const asks = [
      [themed, null],
      [themed, 'tok-free'],
      [{ ...themed, theme: 'nope' }, 'tok-free'],
      [{ format: 'made-up', design: DESIGN }, 'tok-free'],
      [{ format: 'book', design: DESIGN }, 'tok-free'],
    ]
    const seen = []
    for (const [b, token] of asks) {
      const r = await post(page, b, token)
      seen.push(r.status)
      expectUncached(r, 'status ' + r.status)
    }
    expect(seen).toEqual([401, 403, 400, 400, 400])
  })
})

test.describe('(f) the kit menu: choosing a Pro kit and exporting', () => {
  test('an honest Free account choosing a Pro kit is sent to the plans page and the server is never asked', async ({ page }) => {
    watch(page, 'a Free account choosing a Pro kit')
    const { panel, log } = await openDialog(page, { client: 'free', server: 'free', file: 'guidelines', kit: 'Foundry' })
    await expect(primaryButton(panel)).toHaveText('Upgrade to Pro')
    await primaryButton(panel).click()
    await expect(page).toHaveURL(/\/(plans|checkout)(\?|$)/)
    expect(log, 'a locked kit never reaches the route').toHaveLength(0)
  })

  test('a tampered page choosing each Pro kit still gets 403 each time', async ({ page }) => {
    watch(page, 'a tampered client choosing the Pro kits')
    const { panel, log } = await openDialog(page, { client: 'pro', server: 'free', file: 'guidelines-html', kit: 'Foundry' })
    const out = watchOutputs(page)
    for (const [i, name] of ['Foundry', 'Fieldwork', 'Daybook'].entries()) {
      if (i > 0) await chooseFormat(panel, 'guidelines-html', name)
      await primaryButton(panel).click()
      await expect.poll(() => log.length, name + ': the server was asked').toBe(i + 1)
      expect(log[i].status, name).toBe(403)
      expect(log[i].bytes, name).toBeNull()
    }
    expect(out.downloads).toBe(0)
  })
})
