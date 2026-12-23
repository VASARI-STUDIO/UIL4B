import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { normalise, rolesFrom } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/brand/palette.js';
import { contrast, fromOklch, oklch } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/tones.js';
import { loadEngine, renderKitWhole } from '../../api/_lib/exportThemeRoute.js';

mock.method(console, 'warn', () => {});
const E = await loadEngine();
const book = async (theme, hex, extra = {}) => (await renderKitWhole({ theme, what: 'book', size: '16x9', design: { palette: { base: hex, harmony: 'auto', colors: [hex, '#1B1F1C', '#F4F1EA'] }, ...extra }, projectName: 'Harbour & Co', free: false, plan: { id: 'pro' } }, E)).html;
const words = (section) => section.slice(section.indexOf('>') + 1).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ');
// the hexes printed on the status page, in the order Success, Warning, Error, Info
async function statusPage(theme, hex, extra) {
  const page = (await book(theme, hex, extra)).split('<section').map(words)
    .find((x) => /\bSuccess\b[\s\S]*\bWarning\b[\s\S]*\bError\b[\s\S]*\bInfo\b/.test(x) && x.match(/#[0-9A-F]{6}\b/g)?.length === 4);
  assert.ok(page, `${theme} ${hex}: no status page`);
  return page.match(/#[0-9A-F]{6}\b/g);
}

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

const BRANDS = { red: '#C62828', orange: '#F2701D', yellow: '#E8B400', green: '#2E7D32', blue: '#1565C0' };
const gap = (a, b) => { const d = Math.abs(oklch(a).h - oklch(b).h) % 360; return Math.min(d, 360 - d); };

for (const kit of ['43-daybook', '42-fieldwork']) {
  test(`${kit}: with no status colours set, Info is clear of the other three`, async () => {
    for (const [name, hex] of Object.entries(BRANDS)) {
      const drawn = await statusPage(kit, hex), info = drawn[3];
      assert.equal(new Set(drawn).size, 4, `${name}: ${drawn}`);
      if (oklch(info).c > 0.03) for (const other of drawn.slice(0, 3)) assert.ok(gap(info, other) >= 40, `${name}: Info ${info} is close to ${other}`);
    }
  });

  test(`${kit}: a blue brand keeps its own colour as Info`, async () => {
    for (const hex of [BRANDS.blue, '#1F2A44', '#14213D', '#2F4A6D', '#5B7083']) assert.equal((await statusPage(kit, hex))[3], hex);
  });
}

test('the emoji card draws the status colours a project chose', async () => {
  const states = { success: { custom: 300 }, warning: { custom: 200 }, error: { custom: 260 } };
  const chosen = (await statusPage('42-fieldwork', BRANDS.blue, { states })).slice(0, 3);
  const discs = [...(await book('38-foundry', BRANDS.blue, { states })).matchAll(/<circle cx="24" cy="24" r="24" fill="([^"]+)"/g)].map((m) => m[1].toUpperCase());
  assert.deepEqual(discs.slice(0, 3), chosen);
});
