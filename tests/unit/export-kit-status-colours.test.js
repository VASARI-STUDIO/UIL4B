import test from 'node:test';
import assert from 'node:assert/strict';
import { normalise, rolesFrom } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/palette.js';
import { contrast, fromOklch } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/tones.js';

const STATUSES = ['success', 'warning', 'danger'];
const GROUND = '#F7F5F0', INK = '#17181A';
const rolesOf = (hexes) => rolesFrom(normalise([GROUND, INK, ...hexes].map((hex, i) => ({ name: `C${i}`, hex }))));

function faults(hexes) {
  const roles = rolesOf(hexes), out = [];
  for (const mode of ['light', 'dark']) {
    const r = roles[mode];
    if (new Set(STATUSES.map((k) => r[k])).size < 3) out.push(`${hexes} ${mode}: shared ${STATUSES.map((k) => r[k])}`);
    for (const k of STATUSES) if (contrast(r[k], r.surface) < 4.5) out.push(`${hexes} ${mode}: ${k} ${r[k]} is under 4.5:1`);
  }
  return out;
}

test('one brand colour in any hue never gives two statuses the same colour', () => {
  const out = ['#F2701D', '#E8590C'].flatMap((hex) => faults([hex]));
  for (let h = 0; h < 360; h += 5) for (const L of [0.45, 0.6, 0.72, 0.85]) for (const C of [0.08, 0.13, 0.19]) out.push(...faults([fromOklch(L, C, h)]));
  assert.deepEqual(out, []);
});

test('a brand holding an orange and a red keeps three different status colours', () => {
  const out = [['#F2701D', '#D32F2F'], ['#E8590C', '#B3261E'], ['#D32F2F', '#FF8A00'], ['#F2701D', '#E8590C']].flatMap(faults);
  assert.deepEqual(out, []);
});

test('each status takes the brand colour closest to its own hue', () => {
  const near = fromOklch(0.55, 0.13, 30), far = fromOklch(0.55, 0.19, 50);
  assert.equal(rolesOf([far, near]).light.danger, rolesOf([near]).light.danger);
});
