// The kit zip's design-app files (Figma variables, Adobe swatches, desktop fonts, site shell list) are checked by
// scripts/check-kit-app-exports.mjs, which builds every real kit zip and reads the files back. This wraps it so CI runs it.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('../../', import.meta.url)))
const SCRIPT = join(ROOT, 'scripts', 'check-kit-app-exports.mjs')
const run = (file) => spawnSync(process.execPath, [file], { cwd: ROOT, encoding: 'utf8', timeout: 120000 })

test('every kit zip carries valid Figma, Adobe and font files', () => {
  const r = run(SCRIPT)
  assert.equal(r.status, 0, `${r.stdout.split('\n').filter((l) => l.includes('FAIL')).slice(0, 10).join('\n')}\n${r.stderr}`)
  assert.match(r.stdout, /\n(\d+) passed, 0 failed/)
  assert.ok(Number(/(\d+) passed/.exec(r.stdout)[1]) > 1000, 'the check really ran over the kits')
})

test('CONTROL: a role alias pointing at a missing primitive makes the check fail', () => {
  // copy the script with one DTCG alias lookup broken: every role alias now looks up a name that no primitive has
  const src = readFileSync(SCRIPT, 'utf8')
  const needle = 'byPath.get(value.slice(1, -1))'
  assert.ok(src.includes(needle), 'the alias lookup the control breaks is still in the script')
  const dir = mkdtempSync(join(ROOT, 'scripts', '.ctl-'))
  try {
    const copy = join(dir, 'check.mjs')
    const fixed = src.replace(needle, "byPath.get(value.slice(1, -1) + '.missing')").replace(/from '\.\//g, "from '../")
      .replace(/from '\.\.\/api/g, "from '../../api")
    writeFileSync(copy, fixed)
    const r = run(copy)
    assert.notEqual(r.status, 0, 'a broken alias must fail the check')
    assert.match(r.stdout, /FAIL .*alias .* resolves/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
