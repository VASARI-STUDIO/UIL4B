// The palettes the hero loop shows are ones the product makes, and every colour in them is named and drawn right.
import test from 'node:test'
import assert from 'node:assert/strict'
import { BLUE, LOOP_NAMES, LOOP_PALETTES, LOOP_ROLL_SEEDS, PALETTE_SAMPLE } from '../../src/components/home/uil4bKit.js'
import { build, mix } from '../../src/components/home/try/paletteLogic.js'
import { mulberry32, rollPalette } from '../../src/utils/paletteRoll.js'
import { DEMO_STILL } from '../../src/components/home/phone/demoStill.js'
import { TONES, contrast, fgFor, tone } from '../../src/components/home/hero-loop/loopData.js'

const [opening, ...rolls] = LOOP_PALETTES

test('it opens on the five colours the phone demo makes around its green, blue held', () => {
  // Mutation: change any opening colour.
  assert.deepEqual(opening, mix(PALETTE_SAMPLE, [true, false, false, false, false], build(158)))
})

test('each Randomise result is the Palette tool\'s own roll, with the locked blue kept', () => {
  assert.equal(rolls.length, LOOP_ROLL_SEEDS.length)
  rolls.forEach((shown, i) => {
    // Mutation: change a seed or a rolled colour.
    const { colors } = rollPalette({ system: 'auto', isPro: false, rng: mulberry32(LOOP_ROLL_SEEDS[i]) })
    assert.deepEqual(shown, [BLUE, ...colors.slice(1).map((c) => c.toUpperCase())])
  })
})

test('every colour has a name of its own and text on it reads', () => {
  const all = [...new Set(LOOP_PALETTES.flat())]
  assert.equal(new Set(all.map((c) => LOOP_NAMES[c])).size, all.length)
  for (const c of all) {
    assert.ok(LOOP_NAMES[c], `${c} has a name`)
    assert.ok(contrast(c, fgFor(c)) >= 4.5, `${LOOP_NAMES[c]} ${contrast(c, fgFor(c)).toFixed(2)}`)
  }
})

test('every tone is a real colour, reds and pinks included', () => {
  // Mutation: drop the +360 in tone(), and a hue just below red gives a negative channel.
  for (const c of LOOP_PALETTES.flat()) for (const l of TONES) assert.match(tone(c, l), /^#[0-9A-F]{6}$/, `${LOOP_NAMES[c]} T${l}`)
})

test('the phone\'s first frame shows the opening five, named, in ink that reads', () => {
  const cols = [...DEMO_STILL.matchAll(/background:(#[0-9A-F]{6});color:(#[0-9A-F]{6})">.*?<b>(.*?)<\/b><code>(.*?)<\/code>/g)].map((m) => m.slice(1))
  // Mutation: take a name out of the dark-ink list in demoStill.js.
  assert.deepEqual(cols, opening.map((c) => [c, contrast(c, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#0F0F10', LOOP_NAMES[c], c.slice(1)]))
})
