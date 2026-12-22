// /create/icons/<name>/styles answers 200 for an icon that exists and 404 for
// one that does not. middleware.js asks specimenExists(); Iconify is faked.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { specimenExists, specimenRef } from '../../api/_lib/icons/specimenStatus.js'
import middleware, { config } from '../../middleware.js'

const DRAWN = { lucide: ['house'], ph: ['heart', 'heart-bold', 'yarn'] }
const ALIASES = { lucide: ['home'] }
const pick = (table, pack, names) => Object.fromEntries(names.filter((n) => table[pack]?.includes(n)).map((n) => [n, {}]))
const iconify = async (url) => {
  const { pathname, searchParams } = new URL(url)
  const pack = pathname.slice(1, -'.json'.length)
  const names = searchParams.get('icons').split(',')
  return new Response(JSON.stringify({ prefix: pack, icons: pick(DRAWN, pack, names), aliases: pick(ALIASES, pack, names) }))
}
const page = (name) => `/create/icons/${encodeURIComponent(name)}/styles`

test('an icon the pack draws is a page, by ref, by bare name and by alias', async () => {
  for (const name of ['ph:heart-bold', 'home', 'lucide:house']) assert.equal(await specimenExists(page(name), iconify), true, name)
})

test('a bare name only another pack draws is still a page', async () => {
  assert.equal(await specimenExists(page('yarn'), iconify), true)
})

test('a made-up name is not a page', async () => {
  for (const name of ['zz-made-up-icon', 'lucide:zz-made-up-icon', 'nopack:home', 'Not A Name', '../x', 'a:b:c']) {
    assert.equal(await specimenExists(page(name), iconify), false, name)
  }
  assert.equal(specimenRef('/create/icons/%E0%A4%A/styles'), null)
})

test('a real link is not turned into a 404 when Iconify cannot answer', async () => {
  assert.equal(await specimenExists(page('ph:heart'), async () => { throw new Error('offline') }), true)
  assert.equal(await specimenExists(page('ph:heart'), async () => new Response('', { status: 429 })), true)
})

test('the middleware serves the app shell for a real icon and passes on the rest', async (t) => {
  t.mock.method(globalThis, 'fetch', iconify)
  const ask = (name) => middleware(new Request(`https://example.test${page(name)}`))
  assert.equal((await ask('home')).headers.get('x-middleware-rewrite'), 'https://example.test/404.html')
  assert.equal(await ask('zz-made-up-icon'), undefined)
  assert.equal(config.matcher, '/create/icons/:name/styles')
  assert.match(JSON.parse(fs.readFileSync('vercel.json', 'utf8')).ignoreCommand, / middleware\.js /)
})
