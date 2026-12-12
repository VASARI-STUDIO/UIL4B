// Orphan audit, shared by render.mjs and render-brand.mjs (one copy of the logic). ORPHAN_SRC is browser code that installs window.__orphans(pg).
// For every text block on a page it finds the rendered lines (a Range per character, grouped by vertical position) and reports a last line of one word:
//   orphan: "<word>"       block of 24px or more with 3 or more words
//   orphan-body: "<word>"  block of 16px or more with 12 or more words
// A number of 2 or fewer characters on the last line ("24") is not an orphan. SVG text and [data-nocheck] are skipped.
export const ORPHAN_SRC = `window.__orphans = (pg) => {
  const out = [], blocks = new Map();
  const isBlock = (el) => !['inline', 'contents'].includes(getComputedStyle(el).display);
  const walker = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!node.textContent.trim()) continue;
    let el = node.parentElement;
    if (!el || el.closest('svg') || el.closest('[data-nocheck]')) continue;
    while (el && el !== pg && !isBlock(el)) el = el.parentElement;
    if (!el) continue;
    if (!blocks.has(el)) blocks.set(el, []);
    blocks.get(el).push(node);
  }
  for (const [el, nodes] of blocks) {
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize);
    if (fs < 16 || cs.whiteSpace === 'nowrap') continue;
    const words = nodes.map((n) => n.textContent).join(' ').split(/\\s+/).filter(Boolean).length;
    if (words < (fs >= 24 ? 3 : 12)) continue;
    const chars = [];
    for (const n of nodes) {
      const s = n.textContent, r = document.createRange();
      for (let i = 0; i < s.length; i++) {
        if (/\\s/.test(s[i])) { chars.push({ c: ' ' }); continue; }
        r.setStart(n, i); r.setEnd(n, i + 1);
        const b = r.getClientRects()[0];
        chars.push(b ? { c: s[i], y: b.top + b.height / 2 } : { c: ' ' });
      }
      chars.push({ c: ' ' });
    }
    // a new line starts when a character sits clearly lower than the line so far
    const lines = []; let cur = null;
    for (const ch of chars) {
      if (ch.c === ' ') { if (cur) cur.s += ' '; continue; }
      if (!cur || ch.y > cur.y + fs * 0.6) { cur = { y: ch.y, s: '' }; lines.push(cur); }
      cur.s += ch.c;
    }
    if (lines.length < 2) continue;
    const last = lines[lines.length - 1].s.trim().split(/\\s+/).filter(Boolean);
    if (last.length !== 1) continue;
    const w = last[0].replace(/^[^\\p{L}\\p{N}]+|[^\\p{L}\\p{N}]+$/gu, '');
    if (w.length <= 2 && /^\\d+$/.test(w)) continue;
    out.push((fs >= 24 ? 'orphan' : 'orphan-body') + ': "' + w + '"');
  }
  return out;
};`;
