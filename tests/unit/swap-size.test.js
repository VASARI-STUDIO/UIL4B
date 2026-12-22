// Swapping width and height on /create/aspect-ratio must swap the two numbers
// on screen, and swapping twice must give back exactly what was typed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { swapSize } from '../../src/utils/swapSize.js'

// The same whole-pixel solve the calculator runs.
const solve = ({ rw, rh, side, known }) => (side === 'height'
  ? { width: Math.round(known * rw / rh), height: Number(known) }
  : { width: Number(known), height: Math.round(known * rh / rw) })

const CASES = [
  { rw: '1920', rh: '1080', side: 'width', known: '1920' },
  { rw: '9', rh: '16', side: 'width', known: '1920' },
  { rw: '16', rh: '9', side: 'height', known: '1000' },
  { rw: '1456', rh: '816', side: 'width', known: '1001' },
  { rw: '1.91', rh: '1', side: 'width', known: '1200' },
  { rw: '1337', rh: '591', side: 'both', known: '1337' },
]

for (const input of CASES) {
  const label = `${input.rw}:${input.rh}, ${input.side} ${input.known}`
  test(`swap exchanges the dimensions: ${label}`, () => {
    const before = solve(input)
    assert.deepEqual(solve(swapSize(input)), { width: before.height, height: before.width })
  })
  test(`two swaps restore the input: ${label}`, () => {
    assert.deepEqual(swapSize(swapSize(input)), input)
  })
}
