// Every sample website URL lives under /previews/ (vercel.json lets only that path be framed), exists, and is kept out of search.
//  Break: point sampleSiteUrl back at /export-kits/<slug>/site.html. The first assertion fails.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { KIT_MENU, sampleSiteUrl } from '../../src/config/exportKitMenu.js'

test('every sample website URL is under /previews/, exists, and says noindex', () => {
  for (const kit of KIT_MENU) {
    const url = sampleSiteUrl(kit)
    assert.ok(url.startsWith('/previews/'), `${kit.slug}: ${url}`)
    const file = new URL(`../../public${url}`, import.meta.url)
    assert.ok(existsSync(file), `${kit.slug}: ${url} is missing`)
    assert.ok(readFileSync(file, 'utf8').includes('<meta name="robots" content="noindex">'), `${kit.slug}: no noindex`)
  }
})
