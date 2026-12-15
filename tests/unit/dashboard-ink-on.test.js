// The dashboard's hex labels sit on the swatch itself, so their ink must depend on the swatch
// alone. Theme variables (--ink / --on-ink) swap in the light theme and would put dark ink on a
// dark swatch. kit.js imports app modules without extensions, so it is read as source here.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../../src/components/dashboard/kit.js', import.meta.url), 'utf8')
const body = src.slice(src.indexOf('export function inkOn('), src.indexOf('\n}', src.indexOf('export function inkOn(')) + 2)

test('inkOn picks between two fixed inks, never a theme variable', () => {
  assert.ok(body.length > 40, 'inkOn not found in kit.js')
  const returned = body.split('\n').filter((l) => /return .*\?/.test(l)).join('\n')
  assert.ok(returned, 'inkOn has no two-way pick')
  assert.doesNotMatch(returned, /var\(--(on-)?ink\)/, 'the swatch label ink follows the theme')
})

test('the same pick, run: a dark swatch gets light ink and a light swatch dark ink', () => {
  const isHex = (h) => /^#[0-9a-f]{6}$/i.test(h)
  const helpers = src.slice(src.indexOf('const lum ='), src.indexOf('/** The label colour'))
  const consts = src.slice(src.indexOf('const DARK_INK'), src.indexOf('export function inkOn('))
  const inkOn = new Function('isHex', `${helpers}\n${consts}\n${body.replace('export ', '')}\nreturn inkOn`)(isHex)
  assert.equal(inkOn('#1A0B2E'), '#EFEEEA')
  assert.equal(inkOn('#4B1F9E'), '#EFEEEA')
  assert.equal(inkOn('#C9F24D'), '#0B0C0E')
  assert.equal(inkOn('#F5F3FF'), '#0B0C0E')
})
