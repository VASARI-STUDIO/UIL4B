// The generated colour files carry the project name in a comment, and the palette's roles as names.
// Two faults a hostile or merely long input could cause, both through the public builders the
// server runs (api/_lib/codeDocuments.js):
//
//  1. THE NAME ESCAPES ITS COMMENT. A run of hyphens closes an XML comment early, and a form feed
//     (or a line or paragraph separator) ends a Sass `//` comment, so text after it becomes a live line.
//  2. TWO COLOURS GET ONE NAME. `alternative-1` step 950 and `alternative-19` step 50 both became
//     `alternative1950`, so the native group threw for a palette of 19 or more colours.
//
// To see each fail: revert the `safe()` hunk in src/utils/tokenColors.js (1), or the `joinWords`
// hunk in the same file (2).
import test from 'node:test'
import assert from 'node:assert/strict'
import { frameworkFiles, nativeFiles } from '../../api/_lib/codeDocuments.js'

const colours = (n) => Array.from({ length: n }, (_, i) => `#${(((i + 1) * 0x0a1b2c) % 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`)
const designOf = (n) => ({ palette: { base: colours(n)[0], harmony: 'analogous', colors: colours(n) } })

// The characters that end a line in Sass, written as code points so no editor or tool can turn them into real breaks.
const [VT, FF, CR, LS, PS] = [11, 12, 13, 8232, 8233].map((c) => String.fromCharCode(c))
const LINE_BREAKS = ['\n', CR, FF, LS, PS]
const splitLines = (text) => LINE_BREAKS.reduce((parts, b) => parts.flatMap((p) => p.split(b)), [text])

test('a project name of hyphens and markup cannot close the Android XML header comment early', async () => {
  const files = await nativeFiles(designOf(3), { projectName: 'x---><bad/><!--', scope: 'system' })
  const xml = files['android-xml']
  const open = xml.indexOf('<!--')
  const close = xml.indexOf('-->', open)
  const header = xml.slice(open + 4, close)
  assert.ok(header.includes('bad'), 'the name reaches the header comment')
  assert.ok(!header.includes('--'), `the header comment holds a double hyphen: ${JSON.stringify(header.slice(0, 80))}`)
  // The first close is the real one: the line that ends the header, and nothing the name wrote.
  assert.equal(xml.slice(close - 1, close + 3), '\n-->', 'the comment was closed somewhere other than its own last line')
  // The Compose header is a line comment: the same name stays on one line.
  const compose = splitLines(files['android-compose']).find((l) => l.includes('colours for Jetpack Compose'))
  assert.match(compose, /^\/\/ .*colours for Jetpack Compose$/)
})

test('a project name with a form feed or line separator puts no live line in the SCSS file', async () => {
  for (const sep of [FF, LS, PS, VT, CR]) {
    const files = await frameworkFiles(designOf(3), { projectName: `a${sep}$evil: red;`, scope: 'system' })
    const scss = files.scss
    const evil = splitLines(scss).filter((l) => l.includes('$evil'))
    assert.ok(evil.length > 0, `the name reaches the file (${JSON.stringify(sep)})`)
    for (const l of evil) assert.ok(l.startsWith('//'), `${JSON.stringify(sep)} made a live line out of the name: ${l}`)
    for (const b of [FF, LS, PS]) assert.ok(!scss.includes(b), `${JSON.stringify(b)} is left in the file`)
  }
})

test('a 40-colour palette builds the Swift, Android XML and Compose files, with a unique name for every colour', async () => {
  const files = await nativeFiles(designOf(40), { projectName: 'Harbour', scope: 'system' })
  // A name only has to be unique inside its own scope: a Swift extension, a Compose object, an XML resources block.
  const scopes = {
    'ios-swift': { split: /^extension /m, name: /static let (\w+) =/g },
    'android-xml': { split: /<resources>/, name: /<color name="(\w+)">/g },
    'android-compose': { split: /^object /m, name: /^ {4}val (\w+) = Color\(/gm },
  }
  const seen = {}
  for (const [id, { split, name }] of Object.entries(scopes)) {
    const blocks = files[id].split(split).slice(1)
    assert.ok(blocks.length >= 2, `${id}: expected a block for each scope, saw ${blocks.length}`)
    seen[id] = blocks.map((b) => [...b.matchAll(name)].map((m) => m[1]))
    for (const list of seen[id]) {
      assert.deepEqual(list.filter((n, i) => list.indexOf(n) !== i), [], `${id}: two colours share a name`)
    }
  }
  // The pair that used to collide, by name: alternative 1 at 950 and alternative 19 at 50.
  const flat = (id) => seen[id].flat()
  for (const id of Object.keys(scopes)) assert.ok(flat(id).length > 40 * 5, `${id}: only ${flat(id).length} names, so the file is missing colours`)
  assert.ok(flat('ios-swift').includes('alternative1_950') && flat('ios-swift').includes('alternative19_50'))
  assert.ok(flat('android-compose').includes('Alternative1_950') && flat('android-compose').includes('Alternative19_50'))
})
