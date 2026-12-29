// The cap's refusal points at the plans page; a write the browser refused is not the cap.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { transformWithOxc } from 'vite'
import { isCountUnknownMessage } from '../../src/utils/projectCount.js'
import * as sharedStore from '../../src/utils/sharedStore.js'

const PATH = 'src/components/SaveRefusal.jsx'
const { code } = await transformWithOxc(fs.readFileSync(PATH, 'utf8'), PATH, {
  lang: 'jsx',
  jsx: { runtime: 'classic', pragma: 'h', pragmaFrag: 'Fragment' },
})
const body = code.replace(/^import\s[^\n]*\n/gm, '').replace('export default function', 'function')
const SaveRefusal = vm.runInNewContext(`(function(){${body}\n;return SaveRefusal})()`, {
  h: (type, props, ...children) => ({ type, props, children }),
  NavLink: 'NavLink',
  ProPrice: 'ProPrice',
  Fragment: 'Fragment',
  isCountUnknownMessage,
  isNotSavedMessage: sharedStore.isNotSavedMessage,
})
const linksToPlans = (message) => JSON.stringify(SaveRefusal({ message })).includes('/plans')

test('a refused write does not offer Pro', () => {
  assert.equal(linksToPlans(sharedStore.notSavedError().message), false)
})

test('the project cap still does', () => {
  assert.equal(linksToPlans('Free plan saves up to 3 projects. Go Pro for unlimited.'), true)
})
