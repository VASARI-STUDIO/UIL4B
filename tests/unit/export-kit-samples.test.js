// The Export menu's sample pictures and websites, and the app's policy the websites run under.
//
// Seen to fail:
//  1. A PICTURE IS MISSING. Break: delete public/export-kits/foundry/a4p/p07.webp. The completeness test names it.
//  2. THE SAMPLE PAGE'S HASH. Break: edit a sample site.html's script by one character. Its meta no longer names the script's hash.
//  3. THE APP'S POLICY. Break: remove 'unsafe-inline' from script-src in vercel.json without listing siteScriptHashes(). The policy test fails.
//  4. THE FRAME. Break: add allow-same-origin to SITE_FRAME_SANDBOX. The sandbox test fails.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { KIT_MENU, SITE_FRAME_SANDBOX, BOOK_FRAME_SANDBOX, sampleSiteUrl, samplePageUrl } from '../../src/config/exportKitMenu.js'
import { siteScriptHashes, scriptHash } from '../../api/_lib/exportThemes/v2/brandData.js'

const pub = (url) => new URL(`../../public${url}`, import.meta.url)

test('every sample picture exists, 16:9 and A4, and together they stay under 7 MB', () => {
  let bytes = 0
  for (const kit of KIT_MENU) {
    for (const shape of ['16x9', 'a4-portrait']) {
      for (let n = 1; n <= kit.sample.names.length; n++) {
        const url = samplePageUrl(kit, shape, n)
        assert.ok(existsSync(pub(url)), url)
        bytes += statSync(pub(url)).size
      }
      assert.ok(!existsSync(pub(samplePageUrl(kit, shape, kit.sample.names.length + 1))), `${kit.slug} ${shape}: more pictures than page names`)
    }
  }
  assert.ok(bytes < 7 * 1024 * 1024, `${(bytes / 1048576).toFixed(1)} MB`)
})

test('each sample website exists and its meta policy names the hash of its own script', () => {
  for (const kit of KIT_MENU) {
    const html = readFileSync(pub(sampleSiteUrl(kit)), 'utf8')
    const hash = createHash('sha256').update(/<script>(\n[\s\S]*?)<\/script>/.exec(html)[1]).digest('base64')
    assert.ok(html.includes(`script-src 'sha256-${hash}'`), kit.slug)
    assert.equal((html.match(/<script/g) || []).length, 2, kit.slug)
    assert.ok(html.includes(`'sha256-${scriptHash(readFileSync(new URL(`../../api/_lib/exportThemes/fonts/v2/sites/${kit.id}.html`, import.meta.url), 'utf8'))}'`), `${kit.slug}: built from today's template`)
  }
})

test('the app\'s Content-Security-Policy lets the four pages\' inline scripts run (outright, or each by its hash)', () => {
  const headers = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')).headers
    .filter((h) => h.source !== '/scene-stills/(.*)') // files of their own, never the app's pages
    .flatMap((h) => h.headers)
  const policies = headers.filter((h) => /^Content-Security-Policy(-Report-Only)?$/.test(h.key)).map((h) => h.value)
  assert.ok(policies.length > 0)
  for (const p of policies) {
    const script = /script-src([^;]*)/.exec(p)[1]
    const outright = script.includes("'unsafe-inline'") && !/'nonce-|'sha(256|384|512)-/.test(script)
    assert.ok(outright || Object.values(siteScriptHashes()).every((h) => script.includes(`'${h}'`)), 'script-src would block the website previews')
    // a srcdoc frame inherits this: its fonts and pictures are data: and its style is inline
    assert.match(p, /font-src[^;]*data:/)
    assert.match(p, /img-src[^;]*data:/)
    assert.match(p, /style-src[^;]*'unsafe-inline'/)
  }
})

test('the website frame may run its script and save files, and nothing else; the book frame has no permissions', () => {
  assert.equal(SITE_FRAME_SANDBOX, 'allow-scripts allow-downloads')
  assert.ok(!SITE_FRAME_SANDBOX.includes('same-origin'))
  assert.equal(BOOK_FRAME_SANDBOX, '')
})

// Seen to fail: put `${f.src.split('.').pop().toUpperCase()}` back in a site template. A font carried inside the page prints its whole
// data as the button's words, which pushes the page thousands of pixels wide.
test('a font carried inside the page never prints its data as the download button’s words', () => {
  for (const id of ['38-foundry', '42-fieldwork', '43-daybook', '45-uil4b']) {
    const t = readFileSync(new URL(`../../api/_lib/exportThemes/fonts/v2/sites/${id}.html`, import.meta.url), 'utf8')
    assert.ok(t.includes("f.src.startsWith('data:')"), `${id}: names the file type of an inlined font`)
    assert.ok(!/\$\{f\.src\.split\(/.test(t), `${id}: no label made straight from the source`)
  }
})
