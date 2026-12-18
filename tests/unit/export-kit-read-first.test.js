// EXP-53: "Read first" is the first group in the Downloads of every exported kit website, Free and Pro, in the built page itself.
//
// MUTATION: in any api/_lib/exportThemes/fonts/v2/sites/*.html move `${readFirst()}` after the Logo group (or delete it)
//   -> "the built page draws Read first before the template's own groups" goes red for that kit.
import test from 'node:test'
import assert from 'node:assert/strict'
import { inflateRawSync } from 'node:zlib'
import { buildKit, zipEntries, KITS } from '../../scripts/kit-zip-trees.mjs'

const indexOf = (buf) => {
  for (const e of zipEntries(buf)) {
    if (!/\/index\.html$/.test(e.name) || e.name.split('/').length !== 2) continue
    const nl = buf.readUInt16LE(e.off + 26), xl = buf.readUInt16LE(e.off + 28), start = e.off + 30 + nl + xl
    return inflateRawSync(buf.subarray(start, start + e.comp)).toString('utf8')
  }
}
for (const kit of KITS) for (const free of [false, true]) {
  test(`${kit} (${free ? 'Free' : 'Pro'}): the built page draws Read first before the template's own groups`, async () => {
    const html = indexOf((await buildKit(kit, { free })).zip)
    const data = JSON.parse(html.match(/<script type="application\/json" id="brand">([\s\S]*?)<\/script>/)[1].replace(/\\u003c/gi, '<'))
    assert.equal(data.files[0].group, 'Read first', 'the data lists Read first first')
    // the page script draws the Downloads: Read first before the template's Logo group, the rest after Fonts
    const script = html.slice(html.lastIndexOf('Downloads</h2>'))
    const first = script.indexOf('${readFirst()}'), logo = script.search(/<h3(?: class="d")?>Logo<\/h3>/), rest = script.indexOf('${fileGroups()}')
    assert.ok(first > 0 && first < logo && logo < rest, 'readFirst() sits before Logo, fileGroups() after')
    assert.match(html, /const readFirst = \(\) => fileGroups\(B\.files\.filter\(g => g\.group === 'Read first'\)\)/)
    assert.match(html, /const fileGroups = \(list = B\.files\.filter\(g => g\.group !== 'Read first'\)\)/, 'the rest never repeats Read first')
  })
}
