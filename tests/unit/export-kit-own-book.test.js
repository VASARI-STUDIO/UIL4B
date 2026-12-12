// A customer's book is as long as what they have filled in: the menu's picks and names go by page id, and a pick whose page is not in
// the book is skipped.
import test from 'node:test'
import assert from 'node:assert/strict'
import { KIT_MENU, bookFor } from '../../src/config/exportKitMenu.js'

const kit = (id) => KIT_MENU.find((k) => k.id === id)

test('the sample book comes back as it is when the server has sent no ids', () => {
  assert.equal(bookFor(kit('45-uil4b'), undefined), kit('45-uil4b').sample)
})

test('picks and names follow the ids of the book drawn', () => {
  const ids = ['cover', 'open-mark', 'mark', 'palette', 'co-brand', 'files']
  const b = bookFor(kit('45-uil4b'), ids)
  assert.equal(b.lead, 3)
  assert.equal(b.names[b.lead - 1], 'The mark')
  assert.equal(b.names[4], 'Partners')
  assert.equal(b.names.length, ids.length)
  for (const n of [...b.three, ...b.loud, ...b.first]) assert.ok(n >= 1 && n <= ids.length)
})

test('a lead whose page is missing falls to the first loud page that is there', () => {
  const b = bookFor(kit('42-fieldwork'), ['cover', 'contents', 'mark', 'assets'])
  assert.ok(b.lead >= 1 && b.lead <= 4)
  assert.equal(b.three.includes(b.lead), false)
})

test('every id a kit can draw is named, in all four kits', () => {
  for (const k of KIT_MENU) for (const id of [k.own.lead, ...k.own.three, ...k.own.loud, ...k.own.first]) assert.ok(k.own.names[id], `${k.id} ${id}`)
})
