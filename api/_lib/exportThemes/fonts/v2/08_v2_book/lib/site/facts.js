// Facts rows (SPEC 1.2): the one native layer under a page in the reader. What a picture of a page cannot do:
// copy a value, be read at 390, be read by a screen reader. Built from the theme data the page used, nothing else.
// factsFor(theme, id, { edition, logos }) -> html string ('' when the page has none).
import { plainLetters } from '../../../../../../../../src/utils/brandLetters.js';
import { esc } from '../blocks.js';
import { contrast, ratioText, oklchText, rgbText, ramp, verdict } from '../tones.js';

export const slug = (s) => plainLetters(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const kebab = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());

// A Copy button. Both labels sit in one grid cell, so its width never changes when it says Copied.
export const cp = (v, label, aria) => `<button class="cp" type="button" data-v="${esc(v)}" aria-label="${esc(aria || label)}"><span class="c1">${esc(label)}</span><span class="c2" aria-hidden="true">Copied</span></button>`;
const fx = (k, v, a, cols) => `<div class="fx"><div class="fk">${k}</div><div class="fv"${cols ? ` style="--cols:${cols}"` : ''}>${v}</div>${a ? `<div class="fa">${a}</div>` : ''}</div>`;
const ch = (val, act) => `<span class="ch"><span class="val">${esc(val)}</span>${act || ''}</span>`;
const group = (name) => `<h3 class="fg">${esc(name)}</h3>`;
const wrap = (inner, label = 'Values on this page') => (inner ? `<section class="facts" aria-label="${esc(label)}">${inner}</section>` : '');

const dlLink = (href, text, aria) => `<a class="tl" href="${esc(href)}" download aria-label="${esc(aria)}">${esc(text)}</a>`;

function palette(theme) {
  return theme.colours.map((c) => {
    const ok = `oklch(${oklchText(c.hex).replace(/^(\S+) (\S+) (\S+)$/, '$1 $2 $3')})`;
    return fx(esc(c.name), ch(c.hex, cp(c.hex, 'Copy', `Copy hex of ${c.name}`)) + ch(rgbText(c.hex), cp(rgbText(c.hex), 'Copy', `Copy RGB of ${c.name}`)) + ch(ok, cp(ok, 'Copy', `Copy OKLCH of ${c.name}`)), '', 3);
  }).join('');
}

// role -> the ground its ratio is measured on (SPEC 1.2: "ratio on its ground")
function system(theme) {
  let s = '';
  for (const mode of ['light', 'dark']) {
    const R = theme.roles[mode];
    s += group(mode === 'light' ? 'Light' : 'Dark');
    for (const [k, hex] of Object.entries(R)) {
      const grounds = ['surface', 'raised', 'sunken'].includes(k);
      const g = k === 'actionLabel' ? R.action : grounds ? hex : R.surface, fg = grounds ? R.text : hex;
      const tok = `--${kebab(k)}`;
      s += fx(esc(k.replace(/([A-Z])/g, ' $1').replace(/^./, (m) => m.toUpperCase())), ch(tok) + ch(hex, cp(hex, 'Copy', `Copy hex of ${mode} ${k}`)) + ch(ratioText(fg, g)), '', 3);
    }
  }
  return `<p class="lb" style="padding:12px 0 0">Ratios are measured on Surface. Action label is measured on Action, and the three grounds are measured with Text on them.</p>` + s;
}

function tints(theme) {
  return theme.colours.map((c) => {
    const st = ramp(c.hex).steps, name = slug(c.name);
    const css = st.map((x) => `--${name}-${x.step}: ${x.hex};`).join('\n');
    const chips = st.map((x) => `<i style="background:${x.hex}" title="${x.step} ${x.hex}"></i>`).join('');
    const text = st.map((x) => `${x.step} ${x.hex}`).join(', ');
    return fx(esc(c.name), `<span class="ramp" role="img" aria-label="${esc(text)}">${chips}</span>`, cp(css, 'Copy CSS', `Copy CSS of ${c.name} tint ramp`));
  }).join('');
}

function pairs(theme) {
  const cs = theme.colours, opts = (sel) => cs.map((c, i) => `<option value="${c.hex}"${i === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
  const a = cs[0], b = cs[1] || cs[0], r = contrast(a.hex, b.hex);
  return `<div class="tool" data-tool="pairs"><label><span class="lb">Text</span><select data-a>${opts(0)}</select></label><label><span class="lb">Ground</span><select data-b>${opts(1)}</select></label>`
    + `<div class="tr"><span class="sw" data-sw style="color:${a.hex};background:${b.hex}" aria-hidden="true">Aa</span><span class="mono" data-ratio aria-live="polite">${ratioText(a.hex, b.hex)}</span><span class="t14" data-verdict>${verdict(r)}</span></div></div>`;
}

function faces(theme, edition) {
  let s = theme.faceInfo.map((f) => fx(esc(f.family), `<span class="t14">${esc(f.role)}. ${esc(f.weights)}. ${esc(f.licence)}</span>`)).join('');
  if (edition === 'pro') {
    const dflt = theme.brand.faceSample || theme.brand.line;
    s = `<div class="tool"><label style="flex:1"><span class="lb">Try the typeface</span><input data-tester type="text" value="${esc(dflt)}" autocomplete="off" spellcheck="false"></label></div>`
      + `<div class="sample s48" data-s48>${esc(dflt)}</div><div class="sample s96" data-s96>${esc(dflt)}</div>` + s;
  }
  return s;
}

function scale(theme) {
  const fam = (f) => (f === 'm' ? theme.fonts.mono : f === 'd' ? theme.fonts.display : theme.fonts.body);
  return theme.uiType.map((u) => {
    const css = `font-family: ${fam(u.f)};\nfont-size: ${u.size}px;\nline-height: ${u.line}px;\nfont-weight: ${u.weight};${u.ls ? `\nletter-spacing: ${u.ls}em;` : ''}`;
    return fx(esc(u.name), `<span class="t14">${u.size} / ${u.line} / ${u.weight}</span>`, cp(css, 'Copy CSS', `Copy CSS of ${u.name}`));
  }).join('');
}

function logos(theme, id, list) {
  const want = id === 'mark' ? ['symbol'] : id === 'space' ? ['lockup'] : null;
  return list.filter((l) => !want || want.includes(l.kind)).map((l) => fx(esc(l.name), `<span class="mono">${esc(l.path.split('/').pop())}</span>`, dlLink(l.path, 'SVG', `Download ${l.name}, SVG`))).join('');
}

const lineRows = (rows) => rows.map(([k, v]) => fx(esc(k), `<span class="t14">${esc(v)}</span>`, cp(v, 'Copy', `Copy: ${v}`))).join('');

export function factsFor(theme, id, { edition = 'pro', logos: list = [] } = {}) {
  const B = theme.brand;
  switch (id) {
    case 'palette': return wrap(palette(theme));
    case 'system': return wrap(system(theme));
    case 'tints': return wrap(tints(theme));
    case 'pairs': return edition === 'pro' ? wrap(pairs(theme), 'Contrast check') : '';
    case 'faces': return wrap(faces(theme, edition), 'Typefaces');
    case 'scale': return wrap(scale(theme));
    case 'mark': case 'versions': case 'space': return wrap(logos(theme, id, list), 'Logo files');
    case 'lines': return wrap(lineRows([['Primary line', B.line], ...(B.supports || []).map((x, i) => [`Supporting line ${i + 1}`, x.t])]));
    case 'voice': return wrap(lineRows(B.voice.map((v, i) => [`Voice ${i + 1}`, v.t])));
    case 'words': return wrap(lineRows(B.words.map((w) => [`Not: ${w.not}`, w.write])));
    case 'contact': {
      const tel = String(B.phone || '').replace(/[^\d+]/g, '');
      return wrap(fx('Name', `<span class="t14">${esc(B.contactName)}</span>`) + fx('Role', `<span class="t14">${esc(B.contactRole)}</span>`)
        + fx('Email', `<a class="t14" href="mailto:${esc(B.email)}">${esc(B.email)}</a>`, cp(B.email, 'Copy', 'Copy email'))
        + fx('Phone', `<a class="t14" href="tel:${esc(tel)}">${esc(B.phone)}</a>`, cp(B.phone, 'Copy', 'Copy phone')), 'Contact');
    }
    default: return '';
  }
}
