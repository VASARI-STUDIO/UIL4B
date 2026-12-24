// Every gallery gate's copy is built from live counts, never typed.
//
// To see it fail: type a number into a heading or body in src/data/galleryGateCopy.js.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GALLERY_GATE_COPY, libraryGateCopy } from '../../src/data/galleryGateCopy.js'
import { LIBRARY_TOTALS } from '../../src/data/libraryTotals.js'

// Counts no real library holds, so a typed number cannot pass by coincidence.
const SHOWN = 7311
const TOTAL = 9127
const OPENS = 8419
const MORE = TOTAL - SHOWN

for (const name of ['iconGroups', 'prompts']) {
  test(`${name}: the signed-out gate states the counts it is given`, () => {
    const { anon } = GALLERY_GATE_COPY[name]
    assert.equal(anon.heading(OPENS - SHOWN), 'Open 1,108 more, free')
    const body = anon.body(SHOWN, TOTAL, OPENS)
    assert.match(body, /^You're seeing 7,311 of the 9,127 /)
    assert.ok(body.includes('A free account opens 8,419'), body)
    assert.equal(anon.action, 'Create a free account')
    assert.equal(anon.secondary, 'Log in')
  })

  test(`${name}: the Pro gate states the counts it is given and links to the plans`, () => {
    const { pro } = GALLERY_GATE_COPY[name]
    assert.equal(pro.heading(MORE), `Pro opens 1,816 more ${pro.heading(MORE).split(' ').slice(4).join(' ')}`)
    const body = pro.body(SHOWN, TOTAL, MORE)
    assert.ok(body.includes('7,311 of the 9,127'), body)
    // The icon groups heading already says how many Pro opens, so its body does not repeat it.
    assert.equal(body.includes('1,816'), name !== 'iconGroups', body)
    assert.equal(pro.action, 'See what Pro adds')
  })

  test(`${name}: one item reads as a singular`, () => {
    const { anon, pro } = GALLERY_GATE_COPY[name]
    assert.equal(anon.heading(1), 'Open 1 more, free')
    assert.doesNotMatch(pro.heading(1), /s$/)
  })
}

// The palette and gradient libraries' gate: every number is one the page counted
// (S shown, A account, T total, P Pro's extra, opens), except the library's own
// total, which the unknown-filter variant reads from LIBRARY_TOTALS.
const nounFor = (count) => (count === 1 ? 'thing' : 'things')
const COUNTS = { S: SHOWN, A: OPENS, T: TOTAL, P: MORE, opens: OPENS, nounFor }

for (const kind of ['palettes', 'gradients']) {
  test(`${kind}: the signed-out account gate states the counts it is given`, () => {
    const copy = libraryGateCopy(kind, { variant: 'account', anonymous: true, ...COUNTS })
    assert.equal(copy.heading, 'Showing 7,311 of 9,127 things')
    assert.equal(copy.body, 'A free account opens 8,419. Pro opens all 9,127.')
    assert.deepEqual(copy.primary, { label: 'Create a free account', action: 'signup' })
    assert.deepEqual(copy.secondary, { label: 'Log in', action: 'login' })
  })

  test(`${kind}: when a free account opens every match, the account gate names no Pro step`, () => {
    const copy = libraryGateCopy(kind, { variant: 'account', anonymous: true, ...COUNTS, A: 30, T: 30, S: 12 })
    assert.equal(copy.heading, 'Showing 12 of 30 things')
    assert.equal(copy.body, 'A free account opens 30.')
  })

  test(`${kind}: when nothing open matches, the account gate says so instead of "Showing 0"`, () => {
    const copy = libraryGateCopy(kind, { variant: 'account', anonymous: true, ...COUNTS, S: 0, A: 2, T: 2 })
    assert.equal(copy.heading, 'No open things')
    assert.equal(copy.body, 'A free account opens 2.')
  })

  test(`${kind}: the Pro gate states the counts it is given and links to the plans`, () => {
    const free = libraryGateCopy(kind, { variant: 'more', anonymous: false, ...COUNTS })
    assert.equal(free.heading, '7,311 of 9,127 things')
    assert.equal(free.body, 'Pro shows every thing.')
    assert.deepEqual(free.primary, { label: 'See what Pro adds', action: 'plans' })
    assert.equal(free.secondary, undefined)
    const out = libraryGateCopy(kind, { variant: 'more', anonymous: true, ...COUNTS })
    assert.deepEqual(out.primary, { label: 'See what Pro adds', action: 'plans' })
    assert.deepEqual(out.secondary, { label: 'Log in', action: 'login' })
  })

  test(`${kind}: nothing open under the filter says the filter is part of Pro`, () => {
    const copy = libraryGateCopy(kind, { variant: 'pro-only', anonymous: false, ...COUNTS, S: 0 })
    assert.equal(copy.heading, 'Things are part of Pro')
    assert.equal(copy.body, 'Pro opens all 9,127 things.')
    assert.equal(libraryGateCopy(kind, { variant: 'pro-only', anonymous: false, ...COUNTS, S: 0, T: 1 }).heading, 'Thing is part of Pro')
  })

  test(`${kind}: a filter the locked rows cannot answer speaks for the whole library`, () => {
    const total = LIBRARY_TOTALS[kind].toLocaleString('en-AU')
    const out = libraryGateCopy(kind, { variant: 'unknown', anonymous: true, ...COUNTS })
    assert.equal(out.heading, 'Showing 7,311 things')
    assert.equal(out.body, `A free account opens 8,419 of the ${total} ${kind} in the library; Pro opens all ${total}.`)
    assert.equal(libraryGateCopy(kind, { variant: 'unknown', anonymous: true, ...COUNTS, S: 0 }).heading, 'No open things')
    const free = libraryGateCopy(kind, { variant: 'unknown', anonymous: false, ...COUNTS })
    assert.deepEqual(free.primary, { label: 'See what Pro adds', action: 'plans' })
    assert.ok(free.body.includes('opens 7,311 that match') && free.body.includes(`all ${total} ${kind}`), free.body)
    assert.ok(!libraryGateCopy(kind, { variant: 'unknown', anonymous: false, ...COUNTS, S: 0 }).body.includes('opens 0'))
  })

  test(`${kind}: signed out, where a free account adds nothing, the gate offers Pro and not an account`, () => {
    const total = LIBRARY_TOTALS[kind].toLocaleString('en-AU')
    const out = libraryGateCopy(kind, { variant: 'unknown', anonymous: true, accountAdds: false, ...COUNTS, S: 0 })
    assert.equal(out.heading, `Pro opens every ${kind.slice(0, -1)}`)
    assert.ok(out.body.startsWith(`Pro opens all ${total} ${kind}`), out.body)
    assert.deepEqual(out.primary, { label: 'See what Pro adds', action: 'plans' })
    assert.deepEqual(out.secondary, { label: 'Log in', action: 'login' })
    assert.ok(!JSON.stringify(out).includes('signup'), 'no sign-up offer')
    const some = libraryGateCopy(kind, { variant: 'unknown', anonymous: true, accountAdds: false, ...COUNTS })
    assert.ok(some.body.startsWith("You're seeing 7,311 that match"), some.body)
  })
}

test('icon groups: a locked group names its own icon count and sets', () => {
  const { locked } = GALLERY_GATE_COPY.iconGroups
  assert.equal(locked.pro.heading('Commerce'), 'Commerce comes with Pro')
  assert.equal(locked.pro.body(24, 'Solar · Phosphor'), '24 icons from Solar · Phosphor. Pro opens it.')
  assert.equal(locked.free.heading('Commerce'), 'Open Commerce with a free account')
  assert.equal(locked.free.body(1, 'Solar'), '1 icon from Solar. A free account opens it.')
})

// The three signed-out gates a page wires by hand: the number is what a free
// account opens beyond the screen, and the main button creates the account.
const source = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8')
const SIGNUP = "requireLogin\\('[a-z ]+', \\{ free: true, signup: true \\}\\)"

for (const [file, count] of [
  ['pages/IconGroups.jsx', /copy\.anon\.heading\(opens - shown\)/],
  ['components/prompt/PromptGate.jsx', /copy\.anon\.heading\(accountOpens - shown\)/],
  ['pages/IconLibrary.jsx', /ICON_GATE_COPY\.end\.anon\.heading\(freeIconCount, icons\.length\)/],
]) {
  test(`${file}: the signed-out gate counts opens minus shown and opens the create-account view`, () => {
    const src = source(file)
    assert.match(src, count)
    const button = file.endsWith('IconLibrary.jsx')
      ? new RegExp(`action=\\{ICON_GATE_COPY\\.end\\.anon\\.action\\}\\s+onAction=\\{\\(\\) => ${SIGNUP}\\}`)
      : new RegExp(`label: copy\\.anon\\.action, onClick: \\(\\) => ${SIGNUP}`)
    assert.match(src, button)
  })
}

