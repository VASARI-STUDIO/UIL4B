// Where a tool's Back goes: recorded at navigation time, in-app only, session scope.
import test from 'node:test'
import assert from 'node:assert/strict'
import { backTarget, clearOrigins, placeLabel, readOrigin, recordOrigin, restoreScroll, validOrigin } from '../../src/utils/navOrigin.js'

function fakeStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    key: (i) => [...m.keys()][i] ?? null,
    get length() { return m.size },
  }
}

test('only the places a tool is opened from are allowed', () => {
  assert.equal(placeLabel('/tools'), 'Tools')
  assert.equal(placeLabel('/home'), 'Home')
  assert.equal(placeLabel('/projects'), 'Dashboard')
  assert.equal(placeLabel('/discover/palettes'), 'Discover')
  assert.equal(placeLabel('/create/colour'), null)
  assert.equal(placeLabel('//evil.example'), null)
  assert.equal(placeLabel('https://evil.example/tools'), null)
  assert.equal(placeLabel('/\\evil.example'), null)
})

test('a recorded origin keeps its query and scroll, and Back names the place', () => {
  const s = fakeStorage()
  recordOrigin('/create/colour', { pathname: '/tools', search: '?q=pal&category=colour', hash: '' }, 840, s)
  const t = backTarget(readOrigin('/create/colour', s))
  assert.equal(t.to, '/tools?q=pal&category=colour')
  assert.equal(t.label, 'Back to Tools')
  assert.equal(t.scrollY, 840)
})

test('an unknown or foreign origin records nothing and clears the old one (fallback)', () => {
  const s = fakeStorage()
  recordOrigin('/create/colour', { pathname: '/projects', search: '', hash: '' }, 0, s)
  assert.equal(readOrigin('/create/colour', s).label, 'Dashboard')
  recordOrigin('/create/colour', { pathname: '/create/type', search: '', hash: '' }, 0, s)
  assert.equal(readOrigin('/create/colour', s), null)
  assert.equal(backTarget(null), null)
})

test('a tampered stored value is never returned as a destination', () => {
  const s = fakeStorage()
  s.setItem('uil4b:origin:/create/colour', JSON.stringify({ path: '//evil.example', search: '', hash: '' }))
  assert.equal(readOrigin('/create/colour', s), null)
  assert.equal(validOrigin({ path: '/tools', search: 'https://evil.example', hash: '#x' }).search, '')
  assert.equal(validOrigin({ path: '/tools', search: '?a=1\n//x', hash: '' }).search, '')
  s.setItem('uil4b:origin:/create/colour', '{not json')
  assert.equal(readOrigin('/create/colour', s), null)
})

test('a page does not record itself as its own origin', () => {
  const s = fakeStorage()
  assert.equal(recordOrigin('/tools', { pathname: '/tools', search: '?q=x', hash: '' }, 10, s), null)
})

test('session scope: origins are held in the supplied session store only, and a fresh visit clears them', () => {
  const session = fakeStorage()
  const local = fakeStorage()
  recordOrigin('/create/colour', { pathname: '/home', search: '', hash: '' }, 0, session)
  assert.equal(readOrigin('/create/colour', local), null)
  assert.equal(readOrigin('/create/colour', session).label, 'Home')
  clearOrigins(session)
  assert.equal(readOrigin('/create/colour', session), null)
})

test('restoreScroll stops on user input and never undoes it', () => {
  let pos = 0
  let tick = null
  let t = 0
  let stopInput = null
  const cancel = restoreScroll({
    y: 500,
    getY: () => pos,
    setY: (y) => { pos = y },
    onInput: (stop) => { stopInput = stop; return () => {} },
    now: () => t,
    raf: (fn) => { tick = fn; return 1 },
    caf: () => { tick = null },
  })
  tick(); assert.equal(pos, 500)
  pos = 620 // the visitor scrolls
  stopInput()
  assert.equal(tick, null)
  assert.equal(pos, 620)
  cancel()
})

test('restoreScroll reaches a position the page only grows tall enough for late', () => {
  let t = 0
  let tick = null
  let pos = 0
  let room = 100 // how far the page can scroll for now
  restoreScroll({ y: 800, getY: () => pos, setY: (y) => { pos = Math.min(y, room) }, onInput: () => () => {}, now: () => t, raf: (fn) => { tick = fn; return 1 }, caf: () => { tick = null }, ms: 600 })
  t = 1500; tick()
  assert.equal(pos, 100)
  assert.notEqual(tick, null, 'still trying after the old 600ms window')
  room = 2000 // the sections arrive
  t = 1600; tick()
  assert.equal(pos, 800)
  t = 2300; tick()
  assert.equal(tick, null, 'stops 600ms after it got there')
})

test('restoreScroll gives up after its time limit and skips a zero position', () => {
  let t = 0
  let tick = null
  let calls = 0
  restoreScroll({ y: 300, getY: () => 0, setY: () => { calls++ }, onInput: () => () => {}, now: () => t, raf: (fn) => { tick = fn; return 1 }, caf: () => { tick = null }, ms: 600, patientMs: 3000 })
  tick(); t = 700; tick()
  assert.equal(calls, 2)
  assert.notEqual(tick, null, 'a page that cannot reach it yet is still tried')
  t = 3100; tick()
  assert.equal(calls, 3)
  assert.equal(tick, null)
  let ran = false
  // Node has no requestAnimationFrame, so this call supplies its own stubs.
  restoreScroll({ y: 0, getY: () => 0, setY: () => {}, onInput: () => { ran = true; return () => {} }, now: () => 0, raf: () => 1, caf: () => {} })
  assert.equal(ran, false)
})
