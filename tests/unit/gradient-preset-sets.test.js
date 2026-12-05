// The preset gradients for the use-first Gradient tool: hex-exact, named, grouped
// in sets, plus the starters, the palette and job builders, and the state a preset
// becomes inside a use.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PRESETS, STARTERS, SET_TITLES, INK, palettePresets, jobPresets, allPresets, findPreset,
  presetGroups, stateFromPreset, coerceState, startPreset,
} from '../../src/utils/gradientPresets.js'
import { USES, USE_ORDER, capsFor } from '../../src/utils/gradientCapabilities.js'
import { hexToOklchRaw } from '../../src/components/tool/oklch.js'

const stopsOf = (p) => p.stops.map((s) => [s.c, s.p])

test('every linear and radial preset has exactly the spec hexes, positions and geometry', () => {
  const expected = {
    Plaster: [170, [['#F1EEE8', 0], ['#DCD6CB', 100]]],
    Graphite: [160, [['#1C1E22', 0], ['#3A3D44', 100]]],
    Verdigris: [135, [['#2F5D52', 0], ['#8FB8A6', 100]]],
    Wattle: [120, [['#F4C430', 0], ['#E08A1E', 100]]],
    Spinifex: [160, [['#D9B98A', 0], ['#A0522D', 100]]],
    'Ochre dusk': [175, [['#E7B07A', 0], ['#9A4A2C', 55], ['#3A1F1A', 100]]],
    Kelp: [180, [['#0E2A24', 0], ['#3E6B4A', 100]]],
    'Brick and lime icon': [160, [['#E08A1E', 0], ['#7A2E2A', 100]]],
  }
  for (const [name, [angle, stops]] of Object.entries(expected)) {
    const p = findPreset(name)
    assert.equal(p.type, 'linear', name)
    assert.equal(p.angle, angle, name)
    assert.deepEqual(stopsOf(p), stops, name)
  }
  const oxblood = findPreset('Oxblood')
  assert.deepEqual([oxblood.type, oxblood.shape, oxblood.cx, oxblood.cy], ['radial', 'ellipse', 30, 20])
  assert.deepEqual(stopsOf(oxblood), [['#7A2E2A', 0], ['#3B1418', 100]])
  const gum = findPreset('Ghost gum')
  assert.deepEqual([gum.type, gum.shape, gum.cx, gum.cy], ['radial', 'circle', 50, 40])
  assert.deepEqual(stopsOf(gum), [['#EDEBE4', 0], ['#B9C2B4', 100]])
})

test('the three meshes have the spec points, base and softness', () => {
  const pts = (p) => p.points.map((q) => [q.c, q.x, q.y])
  const salt = findPreset('Saltbush')
  assert.deepEqual(pts(salt), [['#E9E4D6', 20, 25], ['#B9C2B4', 80, 20], ['#7E9A86', 70, 80]])
  assert.deepEqual([salt.base, salt.softness], ['#5C6F63', 70])
  const bill = findPreset('Billabong')
  assert.deepEqual(pts(bill), [['#C9B27C', 25, 20], ['#3E6B4A', 75, 30], ['#0E2A24', 60, 85]])
  assert.deepEqual([bill.base, bill.softness], ['#1C1E22', 60])
  const brick = findPreset('Brick and lime')
  assert.deepEqual(pts(brick), [['#F1EEE8', 20, 20], ['#E08A1E', 80, 35], ['#7A2E2A', 35, 80]])
  assert.deepEqual([brick.base, brick.softness], ['#3B1418', 55])
  for (const p of PRESETS.filter((q) => q.type === 'mesh')) assert.equal(p.set, 'mesh')
})

test('there are 13 named presets with unique names and ids, each in a known set', () => {
  assert.equal(PRESETS.length, 13)
  assert.equal(new Set(PRESETS.map((p) => p.name)).size, 13)
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, 13)
  for (const p of PRESETS) assert.ok(SET_TITLES[p.set], `${p.name} set ${p.set}`)
  assert.equal(PRESETS.filter((p) => p.set === 'surfaces').length, 4)
  assert.equal(PRESETS.filter((p) => p.set === 'australian-light').length, 5)
  assert.equal(findPreset('Brick and lime icon').display, 'Brick and lime')
})

test('no preset, starter or built state uses a retired blue', () => {
  const retired = ['#2F6BFF', '#2563EB', '#6E6BFF']
  const text = JSON.stringify([PRESETS, STARTERS, palettePresets(null), jobPresets(null)]).toUpperCase()
  for (const hex of retired) assert.ok(!text.includes(hex), hex)
  for (const p of PRESETS) {
    if (p.type === 'mesh') continue
    for (const s of p.stops) {
      const [, C, H] = hexToOklchRaw(s.c)
      assert.ok(C < 0.04 || H < 200 || H > 300, `${p.name} ${s.c} is not blue or violet`)
    }
  }
})

test('the nine starters are the spec colours in order', () => {
  assert.deepEqual(STARTERS.map((s) => [s.name, s.c]), [
    ['Ink', '#1C1E22'], ['Paper', '#F1EEE8'], ['Wattle', '#F4C430'], ['Ochre', '#E08A1E'], ['Rust', '#A0522D'],
    ['Oxblood', '#7A2E2A'], ['Kelp', '#3E6B4A'], ['Verdigris', '#8FB8A6'], ['Ghost gum', '#B9C2B4'],
  ])
})

const PALETTE = {
  name: 'Harbour Line',
  roles: [['Primary 500', '#1F6F5C'], ['Primary 300', '#7DB8A5'], ['Secondary 500', '#C4742A'], ['Neutral 100', '#EFEDE7'], ['Neutral 300', '#CFCBC0'], ['Neutral 900', '#22231F']],
}

test('"From your palette" builds three Perceived linear presets from the roles', () => {
  const list = palettePresets(PALETTE)
  assert.deepEqual(list.map((p) => [p.name, p.angle]), [['Primary to 300', 160], ['Primary to secondary', 135], ['Neutral wash', 180]])
  assert.deepEqual(stopsOf(list[0]), [['#1F6F5C', 0], ['#7DB8A5', 100]])
  assert.deepEqual(stopsOf(list[1]), [['#1F6F5C', 0], ['#C4742A', 100]])
  assert.deepEqual(stopsOf(list[2]), [['#EFEDE7', 0], ['#CFCBC0', 100]])
  for (const p of list) assert.deepEqual([p.set, p.blend, p.type], ['palette', 'oklch', 'linear'])
})

test('a palette as a plain map works, and no palette or a missing role gives fewer presets', () => {
  const map = Object.fromEntries(PALETTE.roles)
  assert.equal(palettePresets(map).length, 3)
  assert.deepEqual(palettePresets(null), [])
  assert.deepEqual(palettePresets({ roles: [['Primary 500', '#1F6F5C']] }), [])
  const noSecondary = { roles: PALETTE.roles.filter(([n]) => n !== 'Secondary 500') }
  assert.deepEqual(palettePresets(noSecondary).map((p) => p.name), ['Primary to 300', 'Neutral wash'])
})

test('Scrim, Sheen and Spotlight follow the palette, else ink', () => {
  const [scrim, sheen, spot] = jobPresets(PALETTE)
  assert.deepEqual(scrim.stops.map((s) => [s.c, s.p, s.a]), [['#22231F', 0, 0], ['#22231F', 100, 0.7]])
  assert.equal(scrim.angle, 180)
  assert.equal(sheen.stops[1].c, '#1F6F5C')
  assert.ok(hexToOklchRaw(sheen.stops[0].c)[0] > hexToOklchRaw('#1F6F5C')[0], 'Sheen starts lighter than the primary')
  assert.deepEqual([spot.shape, spot.cx, spot.cy], ['circle', 30, 20])
  assert.deepEqual(spot.stops.map((s) => [s.c, s.p, s.a]), [['#1F6F5C', 0, 1], ['#1F6F5C', 70, 0]])
  const bare = jobPresets(null)
  assert.equal(bare[0].stops[0].c, INK)
  assert.equal(bare[2].stops[0].c, INK)
})

test('allPresets lists palette, fixed, then job presets; findPreset reads them', () => {
  assert.equal(allPresets(null).length, 13 + 3)
  assert.equal(allPresets(PALETTE).length, 13 + 3 + 3)
  assert.equal(allPresets(PALETTE)[0].name, 'Primary to 300')
  assert.equal(findPreset('Scrim').set, 'job')
  assert.equal(findPreset('Nothing'), null)
})

test('every use opens on a preset that its own type list takes', () => {
  for (const u of USE_ORDER) {
    const p = startPreset(u)
    assert.ok(p, `${u} start exists`)
    assert.ok(USES[u].types.includes(p.type), `${u} start type`)
    assert.ok(p.stops ? p.stops.length <= capsFor(p.type, u).stops.max : true, `${u} start stop count`)
  }
})

test('preset groups follow each use\'s sets', () => {
  const heroTitles = presetGroups('hero', PALETTE).map((g) => g.title)
  assert.deepEqual(heroTitles, ['From your palette', 'Surfaces', 'Australian light'])
  const icon = presetGroups('icon', null).find((g) => g.title === 'Icon starts')
  assert.deepEqual(icon.presets.map((p) => p.name), ['Wattle', 'Ochre dusk', 'Kelp', 'Oxblood', 'Brick and lime icon'])
  const wall = presetGroups('wall', null)
  assert.deepEqual(wall.map((g) => g.title), ['From your palette', 'Mesh', 'Australian light'])
  assert.deepEqual(wall[2].presets.map((p) => p.name), ['Ghost gum', 'Kelp'])
  const app = presetGroups('app', null)
  assert.deepEqual(app[2].presets.map((p) => p.name), ['Scrim', 'Sheen'])
  assert.equal(presetGroups('css', PALETTE).at(-1).title, 'Built for a job')
})

test('a state from a preset has ids, a selection and a rail or mesh that match its type', () => {
  const kelp = stateFromPreset(findPreset('Kelp'), 'hero')
  assert.equal(kelp.type, 'linear')
  assert.equal(kelp.stops.length, 2)
  assert.ok(kelp.stops.every((s) => s.id && s.a === 1))
  assert.equal(kelp.sel, kelp.stops[0].id)
  assert.equal(kelp.points.length, 4, 'a rail state also carries the points it would enter Mesh with')
  const bill = stateFromPreset(findPreset('Billabong'), 'wall')
  assert.equal(bill.type, 'mesh')
  assert.equal(bill.points.length, 3)
  assert.equal(bill.sel, bill.points[0].id)
  assert.equal(bill.stops.length, 4, 'a mesh state carries the stops it would leave Mesh with')
  assert.equal(stateFromPreset(findPreset('Brick and lime icon'), 'icon').name, 'Brick and lime')
})

test('a mesh preset dropped into a use that does not take Mesh becomes Linear with its colours spread', () => {
  const st = stateFromPreset(findPreset('Billabong'), 'hero')
  assert.equal(st.type, 'linear')
  assert.deepEqual(st.stops.map((s) => [s.c, s.p]), [['#C9B27C', 0], ['#3E6B4A', 33], ['#0E2A24', 67], ['#1C1E22', 100]])
  assert.ok(st.stops.some((s) => s.id === st.sel))
})

test('coerceState thins a rail to the use\'s limit, keeping the first and last, without changing the input', () => {
  const base = stateFromPreset(findPreset('Plaster'), 'css')
  const eight = { ...base, stops: Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, c: `#${String(i).repeat(6)}`, p: i * 14, a: 1 })), sel: 's7' }
  const icon = coerceState(eight, 'icon')
  assert.equal(icon.stops.length, 3)
  assert.equal(icon.stops[0].id, 's0')
  assert.equal(icon.stops[2].id, 's7')
  assert.equal(eight.stops.length, 8)
  const dropped = coerceState({ ...eight, sel: 'gone' }, 'css')
  assert.equal(dropped.sel, 's0')
})
