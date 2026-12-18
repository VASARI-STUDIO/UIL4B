// The rules sheet: one object per theme (theme.rules) that every page reads from, and check_rules.mjs checks the pages against.
// Spec: 05_board/19_rules_sheet_2026_12_05/RULES_SPEC.md. Nothing here touches a page unless a page calls it, and every helper
// is safe on a theme with no `rules` (it returns its fallback, or '' / {}), so an unwired kit renders exactly as before.
//
// Shape (see the spec for the full story):
//   rules = {
//     colours:   [{ name, hex, job, perPage? }, { name: 'Signal 20', hex, of: 'Signal' }, ...]   names unique, one job each, tints name a parent
//     neutrals:  [{ name, hex }]            optional: paper and ink the book draws with that carry no job (a mark may be filled in one)
//     highlight: { colour, perPage } | null
//     mark:      { colour, clear }
//     money:     { face: 'display'|'body'|'mono', size, line, weight, tabular }
//     shadow:    'none' | one CSS box-shadow string
//     rings:     'solid'                    no gradients anywhere
//     type:      [{ role, face, size, line, weight }]
//     facts:     [{ key, value, match: /re/g }]   match's first group (or whole match) must equal value
//     say:       { key: 'sentence' }        rule sentences a page prints, through rule(theme, key)
//   }
import { esc } from './blocks.js';

const HEX = /^#[0-9a-fA-F]{6}$/;
const ROLES = ['money', 'highlight', 'mark', 'accent'];
const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').trim();

export function validateRules(rules) {
  const bad = (m) => { throw new Error(`rules sheet: ${m}`); };
  if (!rules || typeof rules !== 'object') bad('missing');
  const { colours, neutrals = [] } = rules;
  if (!Array.isArray(colours) || !colours.length) bad('colours must be a non-empty list');
  const names = new Map();
  for (const c of [...colours, ...neutrals]) {
    if (!c || typeof c.name !== 'string' || !c.name.trim()) bad('a colour has no name');
    if (!HEX.test(c.hex || '')) bad(`${c.name} has no 6-digit hex (got ${c.hex})`);
    const k = c.name.toLowerCase();
    if (names.has(k)) bad(`duplicate colour name ${c.name}`);
    names.set(k, c);
  }
  const jobs = new Map();
  for (const c of colours) {
    if (c.of != null) {
      const p = names.get(String(c.of).toLowerCase());
      if (!p || !colours.includes(p)) bad(`${c.name} is of ${c.of}, which is not a colour on the sheet`);
      if (p.of != null) bad(`${c.name} is a tint of ${c.of}, which is itself a tint`);
      if (c.perPage != null) bad(`${c.name} is a tint: set perPage on its parent ${c.of}`);
      continue;
    }
    if (typeof c.job !== 'string' || !c.job.trim()) bad(`${c.name} has no job`);
    const j = norm(c.job);
    if (jobs.has(j)) bad(`${c.name} and ${jobs.get(j)} share the job "${c.job}"`);
    jobs.set(j, c.name);
    if (c.perPage != null && !(Number.isInteger(c.perPage) && c.perPage >= 1)) bad(`${c.name} perPage must be a whole number from 1`);
  }
  const known = (n) => names.has(String(n).toLowerCase());
  if (rules.highlight) {
    if (!known(rules.highlight.colour) || !colours.includes(names.get(String(rules.highlight.colour).toLowerCase()))) bad(`highlight colour ${rules.highlight.colour} is not a colour on the sheet`);
    if (!Number.isInteger(rules.highlight.perPage) || rules.highlight.perPage < 1) bad('highlight.perPage must be a whole number from 1');
  }
  if (rules.mark && !known(rules.mark.colour)) bad(`mark colour ${rules.mark.colour} is not a colour on the sheet`);
  if (rules.money) {
    const m = rules.money;
    for (const k of ['face', 'size', 'line', 'weight']) if (m[k] == null || m[k] === '') bad(`money.${k} is missing`);
  }
  if (rules.shadow != null && typeof rules.shadow !== 'string') bad('shadow must be "none" or a CSS box-shadow string');
  if (rules.type != null && !Array.isArray(rules.type)) bad('type must be a list');
  const keys = new Set();
  for (const f of rules.facts || []) {
    if (!f.key || keys.has(f.key)) bad(`fact key ${f.key || '(none)'} is missing or repeated`);
    keys.add(f.key);
    if (typeof f.value !== 'string' || !f.value) bad(`fact ${f.key} has no value`);
    if (!(f.match instanceof RegExp)) bad(`fact ${f.key} needs a match regex`);
  }
  if (rules.say != null) {
    if (typeof rules.say !== 'object') bad('say must be an object of key: sentence');
    for (const [k, v] of Object.entries(rules.say)) if (typeof v !== 'string' || !v.trim()) bad(`say.${k} must be a sentence`);
  }
  return rules;
}

// One validation per sheet, then cached: a bad sheet throws the first time any helper reads it.
const OK = new WeakSet();
const sheet = (theme) => {
  const r = theme && theme.rules;
  if (!r) return null;
  if (!OK.has(r)) { validateRules(r); OK.add(r); }
  return r;
};
export const hasRules = (theme) => !!(theme && theme.rules);

// col(theme, name): the hex of a colour by name (tints and neutrals too). Throws on an unknown name.
// A theme with no rules returns `fallback` (undefined unless you pass one), so an unwired page keeps its literal.
export function col(theme, name, fallback) {
  const r = sheet(theme);
  if (!r) return fallback;
  const c = [...r.colours, ...(r.neutrals || [])].find((x) => x.name.toLowerCase() === String(name).toLowerCase());
  if (!c && theme.source) return fallback !== undefined ? fallback : (theme.colours || []).find((x) => x.name.toLowerCase() === String(name).toLowerCase())?.hex;
  if (!c) throw new Error(`rules sheet: no colour named ${name} (have ${[...r.colours, ...(r.neutrals || [])].map((x) => x.name).join(', ')})`);
  return c.hex;
}

// rule(theme, key): a rule sentence the page prints, as <span data-rule="key">text</span>. The key is a rules.say key,
// or `job.<Colour>` for a colour's job sentence. Throws on an unknown key. No rules: returns `fallback` ('' if none), as plain text.
// Job sentences for a project's own colours, by the role lib/brand/palette.js gave each.
const BRAND_JOB = { ground: 'The ground most pages sit on.', ink: 'Text, lines and the mark.', second: 'Panels and the second dark.', accent: 'Actions and the one highlight on a page.', highlight: 'The one highlight on a page.', other: 'A supporting colour, used sparingly.' };

// With a brand applied (theme.source set), an unknown colour or job falls back to the brand's own colours instead of throwing.
export function rule(theme, key, fallback = '') {
  const r = sheet(theme);
  if (!r) return fallback;
  let text;
  if (/^job\./.test(key)) {
    const c = r.colours.find((x) => x.name.toLowerCase() === key.slice(4).toLowerCase() && x.of == null);
    if (theme.source) {
      // a project's brand is applied: its colours are its own (even one that shares a sheet colour's name), so the job is the
      // role the brand gives it ("Actions and links"), else the role lib/brand/palette.js assigned, else a plain line
      const bc = (theme.colours || []).find((x) => x.name.toLowerCase() === key.slice(4).toLowerCase());
      const own = bc && bc.role && !BRAND_JOB[bc.role] && /\s/.test(String(bc.role).trim()) ? String(bc.role).trim() : '';
      text = own ? own.replace(/\.?$/, '.') : fallback || BRAND_JOB[bc && bc.role] || BRAND_JOB.other;
      return `<span data-rule="${esc(key)}">${esc(text)}</span>`;
    }
    if (!c) throw new Error(`rules sheet: no job for ${key.slice(4)}`);
    text = c.job;
  } else {
    text = r.say && r.say[key];
    if (text == null) throw new Error(`rules sheet: no say.${key} (have ${Object.keys(r.say || {}).join(', ') || 'none'})`);
  }
  return `<span data-rule="${esc(key)}">${esc(text)}</span>`;
}

// money(theme): the style of the big figure. { face, family, size, line, weight, tabular, css }; css is a ready style string.
// No rules: {} with css ''.
export function money(theme) {
  const r = sheet(theme);
  if (!r || !r.money) return { css: '' };
  const m = r.money, f = theme.fonts || {};
  const family = f[m.face] || m.face;
  const css = `font-family:${family};font-size:${m.size}px;line-height:${m.line}px;font-weight:${m.weight};${m.tabular ? 'font-variant-numeric:tabular-nums;' : ''}`;
  return { face: m.face, family, size: m.size, line: m.line, weight: m.weight, tabular: !!m.tabular, css };
}

// role(name): the attribute string for a ruled role, e.g. data-role="money". Pass the theme as well and a theme with no rules gets ''.
export function role(name, theme) {
  if (!ROLES.includes(name)) throw new Error(`rules sheet: unknown role ${name} (money, highlight, mark, accent)`);
  if (arguments.length > 1 && !hasRules(theme)) return '';
  return `data-role="${name}"`;
}

// The phrases check 7 looks for in hand-typed text: every say sentence and every colour job.
export function rulePhrases(rules) {
  return [...Object.values(rules.say || {}), ...rules.colours.filter((c) => c.of == null).map((c) => c.job)].map(norm).filter((p) => p.length >= 8);
}
export { norm as normPhrase };
