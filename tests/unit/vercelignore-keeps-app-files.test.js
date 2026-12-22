// .vercelignore is applied to the Vercel upload before the build. A pattern with no leading slash matches at ANY
// depth, so `brand/` also removed api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/ and every kit export 500'd.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

test('.vercelignore removes no tracked file from api/, src/, public/ or scripts/', () => {
  // git applies the same gitignore matching rules to the file that Vercel's uploader does.
  const out = execFileSync('git', ['ls-files', '-ci', '--exclude-from=.vercelignore', '--', 'api', 'src', 'public', 'scripts'], { encoding: 'utf8' })
  assert.deepEqual(out.split('\n').filter(Boolean), [])
})

test('a change to .vercelignore alone is deployed', () => {
  const { ignoreCommand } = JSON.parse(readFileSync('vercel.json', 'utf8'))
  assert.match(ignoreCommand, /(^|\s)\.vercelignore(\s|$)/)
})
