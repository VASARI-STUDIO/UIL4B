// What a shared link to any page of the site shows: one title, one short
// description and one 1200x630 card that exists, never the 404 page's.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAGE_DESCRIPTIONS, PAGE_TITLES } from '../../src/data/routeMetaGated.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'
import { SHOWCASE_PIECES } from '../../src/data/communityShowcase.js'
import { prerenderRoutes } from '../../scripts/route-matrix.mjs'
import { cardFor, DEFAULT_CARD, HOME_CARD } from '../../scripts/share-cards.mjs'
import { toolCardFor } from '../../scripts/shell-copy.mjs'
import { HOME_SHELL_ROUTES } from '../../scripts/home-shell.mjs'
import { guideFor, shellContentFor } from '../../scripts/page-shell.mjs'
import { applyPhoneBar } from '../../scripts/phone-bar-shell.mjs'
import { privateShellMeta } from '../../scripts/private-shells.mjs'
import { PLAN_LADDER } from '../../src/config/planLadder.js'
import { renderGuideBodies } from '../../scripts/guide-html.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const rewrites = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8')).rewrites

// Real pages that are private: listed here, not imported, so dropping one from
// the build's own list fails this file.
const PRIVATE = ['/checkout', '/checkout/return', '/login', '/onboarding', '/projects', '/reset-password', '/settings']
const ROUTES = [...prerenderRoutes(), ...PRIVATE]
const PRIVATE_TITLES = {
  '/checkout': 'Checkout | UI L4B',
  '/checkout/return': 'Confirming your checkout | UI L4B',
  '/login': 'Log in | UI L4B',
  '/onboarding': 'Start with your brand colour | UI L4B',
  '/projects': 'Projects | UI L4B',
  '/reset-password': 'Reset password | UI L4B',
  '/settings': 'Settings | UI L4B',
}

/** Width and height from a PNG or JPEG header. */
function sizeOf(file) {
  const b = readFileSync(file)
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]
  let i = 2
  while (i < b.length) {
    const marker = b[i + 1]
    if (marker >= 0xc0 && marker <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
    i += 2 + b.readUInt16BE(i + 2)
  }
  throw new Error(`no size in ${file}`)
}

test('no real page is served the 404 shell', () => {
  for (const route of ROUTES) {
    const hit = rewrites.find((r) => r.source === route)
    assert.equal(hit?.destination, `${route}/index.html`, route)
  }
})

test('every public page has its own title and a description under 160 characters', () => {
  for (const route of prerenderRoutes()) {
    assert.ok(PAGE_TITLES[route] && !/page not found/i.test(PAGE_TITLES[route]), `${route}: title`)
    const d = PAGE_DESCRIPTIONS[route]
    assert.ok(d && d.length < 160, `${route}: description is ${d?.length ?? 'missing'}`)
  }
})

test('every page points at a card that exists at 1200x630', () => {
  for (const route of ROUTES) {
    const card = route === '/home' ? HOME_CARD : (toolCardFor(route) || cardFor(route))
    const file = path.join(root, 'public', card.path ?? `previews/${card.file}`)
    assert.ok(existsSync(file), `${route}: ${file} is missing`)
    assert.deepEqual(sizeOf(file), [1200, 630], `${route}: ${file}`)
  }
})

test('each community piece shares its own picture, not the logo', () => {
  for (const { id } of SHOWCASE_PIECES) {
    const card = cardFor(`/community/${id}`)
    assert.notEqual(card.id, DEFAULT_CARD.id, id)
    assert.equal(card.file, `pieces/${id}.jpg`)
  }
})

test('the word pages send their own text before the app loads', async () => {
  const bodies = await renderGuideBodies()
  const words = (route) => String(bodies[route] || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  for (const [route, least] of [['/plans', 500], ['/terms', 1000], ['/privacy', 1000], ['/learn/help', 300],
    ['/learn/principles', 200], ['/credits', 500], ['/info', 300], ['/mobile', 100], ['/feedback', 30],
    ['/community', 80], ['/discover', 80], ['/discover/palettes', 80], ['/discover/gradients', 80],
    ...(isHeldRoute('/discover/buttons') ? [] : [['/discover/buttons', 80]]), ['/u/uil4b', 40], ...SHOWCASE_PIECES.map((p) => [`/community/${p.id}`, 40])]) {
    assert.ok(words(route) >= least, `${route}: ${words(route)} words`)
    assert.doesNotMatch(bodies[route], /<h1|<img|<svg|<button|\sclass=|Checking the live price/, route)
  }
})

test('each private page is sent with its own title', () => {
  for (const route of PRIVATE) assert.equal(privateShellMeta(route).title, PRIVATE_TITLES[route], route)
})

// The app draws the phone tab bar on every private page but the two it renders
// without its nav; the served page must agree, or the bar appears late or flashes.
const WITH_BAR = ['/checkout', '/checkout/return', '/projects', '/reset-password', '/settings']
test('the private pages that show the phone bar are sent with it, the others without', () => {
  for (const route of PRIVATE) {
    const shell = applyPhoneBar('<body></body>', route)
    assert.equal(shell.includes('id="boot-tabs"'), WITH_BAR.includes(route), route)
  }
})

// The text in a page before the app loads is the same for everyone and is read
// by crawlers: no personal detail, and no price that could be wrong.
const CONTACT = 'support@uil4b.com' // the product's public mailbox, printed on the legal and help pages
function assertSafeEarlyText(route, html) {
  const text = html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x40;|&#64;/g, '@')
  const emails = `${text} ${(html.match(/mailto:[^"]*/g) || []).join(' ')}`.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []
  assert.deepEqual(emails.filter((e) => e !== CONTACT), [], `${route}: email addresses`)
  assert.doesNotMatch(text, /\b(?:signed in as|welcome back)\b/i, `${route}: account text`)
  // A guide quotes other people's figures as its evidence; those are not our prices.
  if (guideFor(route)) return
  const money = [...text.matchAll(/(?:\b[A-Z]{1,3})?[$£€¥]\s?\d+(?:[.,]\d+)*/g)].map((m) => m[0])
  // Terms prints the plan prices in US dollars, so they must be the ladder's.
  const allowed = route === '/terms'
    ? PLAN_LADDER.flatMap((p) => [`$${p.approvedTotal}`, `US$${p.approvedTotal}`])
    : ['$0']
  assert.deepEqual(money.filter((m) => !allowed.includes(m)), [], `${route}: prices`)
}

test('no prerendered page sends an email address, account text or a doubtful price early', async () => {
  const bodies = await renderGuideBodies()
  for (const route of prerenderRoutes().filter((r) => !HOME_SHELL_ROUTES.has(r))) {
    const { h1, intro, prose } = shellContentFor(route, bodies)
    assertSafeEarlyText(route, `${h1} ${intro} ${prose}`)
  }
})

const dist = path.join(root, 'dist')
test('the built shells carry one title, one description and one card each', { skip: !existsSync(path.join(dist, '404.html')) && 'no build' }, () => {
  for (const route of ['', ...ROUTES]) {
    const html = readFileSync(path.join(dist, route, 'index.html'), 'utf8')
    const all = (re) => [...html.matchAll(re)].map((m) => m[1])
    const titles = all(/<title>([^<]*)<\/title>/g)
    const descriptions = all(/<meta name="description" content="([^"]*)"/g)
    const cards = all(/<meta property="og:image" content="https:\/\/[^/]+\/([^"]+)"/g)
    assert.equal(titles.length, 1, `${route}: titles`)
    assert.doesNotMatch(titles[0], /page not found/i, route)
    assert.equal(descriptions.length, 1, `${route}: descriptions`)
    assert.ok(descriptions[0].replace(/&[a-z]+;/g, '_').length < 160, `${route}: description length`)
    assert.equal(cards.length, 1, `${route}: cards`)
    assert.ok(existsSync(path.join(dist, cards[0])), `${route}: ${cards[0]}`)
    // The written file too: this covers the home shell, which only a build has.
    assertSafeEarlyText(route || '/', html.slice(html.indexOf('<div id="root">'), html.indexOf('<noscript>')))
    if (PRIVATE.includes(route)) {
      assert.match(html, /<meta name="robots" content="noindex,follow"/, route)
      assert.equal(titles[0], PRIVATE_TITLES[route], route)
      assert.equal(html.includes('id="boot-tabs"'), WITH_BAR.includes(route), `${route}: phone bar`)
    }
  }
})
