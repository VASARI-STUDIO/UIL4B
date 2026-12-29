// The Edit mode stage: the server's page in a sandboxed frame (`sandbox="allow-scripts"`, never allow-same-origin, so the page has an
// opaque origin and can reach neither the app nor the person's session), and a small fixed script that talks to the app by postMessage.
//
// This file holds everything the two sides share, with no DOM, so a test can run it:
//   BRIDGE_SOURCE        the frame's script. Ours and fixed: nothing from an edit or from the page is ever put into it.
//   editorDoc(html, css, nonce)   the page's document with the server's CSP meta swapped for one that lets only this script run
//   readFrameMessage(event, frameWindow, isSlot)   the app's check of a message from the frame: from that frame, one known shape
//   textMessage / markMessage / unitMessage / hoverClear    what the app sends (words travel as data, never as markup)
//
// The frame finds slots with getAttribute('data-slot') into a Map (never a built selector), reports hover and click on a slot, draws the
// crop marks and the tag itself, and sets live text with textContent until the server's redraw replaces the page.
import { bookWithLayout } from '../../components/export/kitWall.js'

export const FRAME_TAG = 'uil4b-kit-stage'
export const EDITOR_FRAME_SANDBOX = 'allow-scripts'
export const MAX_DOC_CHARS = 2_000_000
const CSP_META = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/i
const NUM_LIMIT = 100000
const MAX_WORDS = 200

/**
 * Where the word's tag goes: beside the word `r`, then above, below or before it, then further up or down, taking the first place that
 * covers none of the page's words (`texts`, boxes {x,y,w,h}) and stays inside `area` (the part of the page on screen); failing that,
 * the one that covers least. Runs inside the frame too (its
 * source is put into the bridge), so it uses nothing from outside itself.
 */
export function placeTag(r, w, h, area, u, texts) {
  var e = 4 * u, l = area.x + e, top = area.y + e, rt = area.x + area.w - e, bt = area.y + area.h - e
  var mid = r.y + r.h / 2 - h / 2, x = Math.max(l, Math.min(r.x, rt - w)), above = r.y - 8 * u - h, below = r.y + r.h + 8 * u
  var at = [[r.x + r.w + 12 * u, mid], [x, above], [x, below], [r.x - 12 * u - w, mid]]
  for (var k = 1; k <= 6; k++) at.push([x, above - k * (h + e)], [x, below + k * (h + e)])
  var best = null, least = Infinity
  for (var i = 0; i < at.length; i++) {
    var px = at[i][0], py = at[i][1], cover = 0
    if (px < l || py < top || px + w > rt || py + h > bt) continue
    for (var j = 0; j < texts.length; j++) {
      var t = texts[j]
      cover += Math.max(0, Math.min(px + w, t.x + t.w) - Math.max(px, t.x)) * Math.max(0, Math.min(py + h, t.y + t.h) - Math.max(py, t.y))
    }
    if (cover < least) { best = { x: px, y: py }; least = cover }
    if (!cover) break
  }
  return best || { x: x, y: Math.max(top, above >= top ? above : below) }
}

export const BRIDGE_SOURCE = `(function () {
  var placeTag = ${placeTag};
  var TAG = ${JSON.stringify(FRAME_TAG)};
  var slots = new Map(), unit = 1, hoverId = '', markId = '', label = '', layer = null, hoverLayer = null, tag = null;
  function send(m) { m.tag = TAG; parent.postMessage(m, '*'); }
  function collect() {
    slots = new Map();
    var all = document.querySelectorAll('[data-slot]');
    for (var i = 0; i < all.length; i++) {
      var el = all[i], id = el.getAttribute('data-slot'), kind = el.getAttribute('data-kind');
      if (!id || kind === 'logo' || kind === 'image' || el.getClientRects().length === 0) continue;
      var list = slots.get(id);
      if (!list) { list = []; slots.set(id, list); }
      list.push(el);
      el.style.cursor = 'pointer';
    }
  }
  function rectOf(el) {
    // The words, not the slot's box: a Range over the slot's text nodes (a slot can be as wide as its swatch).
    var b = el.getBoundingClientRect(), o = document.body.getBoundingClientRect();
    try {
      var r = document.createRange();
      r.selectNodeContents(el);
      var t = r.getBoundingClientRect();
      if (t.width > 0 && t.height > 0) b = t;
    } catch (err) { /* keep the box */ }
    return { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height };
  }
  // The colour painted behind the words: the top-most filled box under the slot's centre that is not the slot itself (a swatch is
  // often a sibling drawn behind its text, so walking up the parents would find only the page).
  function hex(el) {
    var r = rectOf(el), o = document.body.getBoundingClientRect();
    var stack = document.elementsFromPoint(r.x + o.left + r.w / 2, r.y + o.top + r.h / 2);
    for (var k = 0; k < stack.length; k++) {
      var n = stack[k];
      if (n === el || el.contains(n)) continue;
      var m = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/.exec(getComputedStyle(n).backgroundColor || '');
      if (m && (m[4] === undefined || Number(m[4]) > 0.5)) {
        var h = '#';
        for (var i = 1; i <= 3; i++) h += ('0' + Math.min(255, Number(m[i])).toString(16)).slice(-2);
        return h;
      }
    }
    return '';
  }
  function sendSwatches() {
    var list = [];
    slots.forEach(function (els, id) { var c = hex(els[0]); if (c) list.push([id, c]); });
    send({ t: 'swatches', list: list.slice(0, 200) });
  }
  // The words the page draws for each slot as it arrived (textContent of the first element, whitespace squeezed), sent once per page.
  function sendDefaults() {
    var list = [];
    slots.forEach(function (els, id) {
      var t = (els[0].textContent || '').replace(/\\s+/g, ' ').trim();
      if (t && t.length <= 200) list.push([id, t]);
    });
    send({ t: 'defaults', list: list.slice(0, 200) });
  }
  // The boxes of every line of words the page draws, but the marked one's own and the marks'.
  function wordBoxes(skip) {
    var out = [], o = document.body.getBoundingClientRect(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (var n = walk.nextNode(); n; n = walk.nextNode()) {
      var p = n.parentElement;
      if (!n.nodeValue.trim() || !p || p.tagName === 'SCRIPT' || p.tagName === 'STYLE' || skip.contains(n) || (layer && layer.contains(n))) continue;
      var r = document.createRange();
      r.selectNodeContents(n);
      var list = r.getClientRects();
      for (var i = 0; i < list.length; i++) if (list[i].width > 0 && list[i].height > 0) out.push({ x: list[i].left - o.left, y: list[i].top - o.top, w: list[i].width, h: list[i].height });
    }
    return out;
  }
  function dark(el) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      var m = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/.exec(getComputedStyle(n).backgroundColor || '');
      if (m && (m[4] === undefined || Number(m[4]) > 0.5)) return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 < 0.5;
    }
    return false;
  }
  function gapTo(id, r) {
    var best = 1e9;
    slots.forEach(function (list, other) {
      if (other === id) return;
      for (var i = 0; i < list.length; i++) {
        var o = rectOf(list[i]);
        var dx = Math.max(0, o.x - (r.x + r.w), r.x - (o.x + o.w)), dy = Math.max(0, o.y - (r.y + r.h), r.y - (o.y + o.h));
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > 0 && d < best) best = d;
      }
    });
    return best;
  }
  function bar(into, x, y, w, h, color, alpha) {
    var d = document.createElement('div');
    var s = d.style;
    s.position = 'absolute'; s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px'; s.background = color; s.opacity = alpha;
    into.appendChild(d);
  }
  function layerOf(old, z) {
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    var s = d.style;
    s.position = 'absolute'; s.left = '0'; s.top = '0'; s.width = '100%'; s.height = '100%'; s.pointerEvents = 'none'; s.zIndex = z;
    document.body.appendChild(d);
    return d;
  }
  function marks(into, el, id, stroke, alpha) {
    var r = rectOf(el), u = unit, gap = gapTo(id, r), off = Math.min(5 * u, gap / 2), arm = Math.min(8 * u, 2 * off + 2 * u);
    var W = document.body.clientWidth, H = document.body.clientHeight, edge = 4 * u, st = stroke * u;
    var color = dark(el) ? '#F5F5F2' : '#121418';
    function cl(v, hi) { return Math.max(edge, Math.min(hi - edge, v)); }
    var x0 = r.x - off, y0 = r.y - off, x1 = r.x + r.w + off, y1 = r.y + r.h + off;
    var xl = cl(x0, W), xr = cl(x1, W), yt = cl(y0, H), yb = cl(y1, H);
    bar(into, xl, yt, arm, st, color, alpha); bar(into, xl, yt, st, arm, color, alpha);
    bar(into, xr - arm, yt, arm, st, color, alpha); bar(into, xr - st, yt, st, arm, color, alpha);
    bar(into, xl, yb - st, arm, st, color, alpha); bar(into, xl, yb - arm, st, arm, color, alpha);
    bar(into, xr - arm, yb - st, arm, st, color, alpha); bar(into, xr - st, yb - arm, st, arm, color, alpha);
    return r;
  }
  function drawMark() {
    layer = layerOf(layer, 2);
    if (!markId || !slots.has(markId)) return;
    var el = slots.get(markId)[0], r = marks(layer, el, markId, 2, 1);
    var t = document.createElement('div'), s = t.style, u = unit;
    t.textContent = label;
    s.position = 'absolute'; s.whiteSpace = 'nowrap'; s.background = '#E9FF64'; s.color = '#0F0F10'; s.font = '600 ' + 11 * u + 'px/1.2 system-ui, sans-serif';
    s.padding = 2 * u + 'px ' + 6 * u + 'px'; s.borderRadius = 3 * u + 'px'; s.top = '0'; s.left = '0';
    if (!label) s.display = 'none';
    layer.appendChild(t);
    // A unit under 1 means the app has zoomed in on the word by 1 / unit: only that window of the page is on screen.
    var W = document.body.clientWidth, H = document.body.clientHeight, z = Math.min(1, u);
    var area = { x: Math.max(0, Math.min(W - W * z, r.x + r.w / 2 - W * z / 2)), y: Math.max(0, Math.min(H - H * z, r.y + r.h / 2 - H * z / 2)), w: W * z, h: H * z };
    var at = placeTag(r, t.offsetWidth, t.offsetHeight, area, u, wordBoxes(el));
    s.left = at.x + 'px'; s.top = at.y + 'px';
    send({ t: 'rect', id: markId, x: r.x, y: r.y, w: r.w, h: r.h });
  }
  function drawHover() {
    hoverLayer = layerOf(hoverLayer, 1);
    if (hoverId && hoverId !== markId && slots.has(hoverId)) marks(hoverLayer, slots.get(hoverId)[0], hoverId, 1, 0.4);
  }
  document.addEventListener('mouseover', function (e) {
    var t = e.target, el = t && t.closest ? t.closest('[data-slot]') : null, id = el ? el.getAttribute('data-slot') : '';
    if (!id || !slots.has(id)) { if (hoverId) { hoverId = ''; drawHover(); send({ t: 'leave' }); } return; }
    if (id !== hoverId) { hoverId = id; drawHover(); send({ t: 'hover', id: id }); }
  });
  document.addEventListener('mouseleave', function () { if (hoverId) { hoverId = ''; drawHover(); send({ t: 'leave' }); } });
  document.addEventListener('click', function (e) {
    var t = e.target, el = t && t.closest ? t.closest('[data-slot]') : null, id = el ? el.getAttribute('data-slot') : '';
    if (id && slots.has(id)) send({ t: 'click', id: id });
  });
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (e.source !== parent || !d || typeof d !== 'object' || d.tag !== TAG) return;
    if (d.t === 'unit') { if (typeof d.unit === 'number' && isFinite(d.unit) && d.unit > 0 && d.unit < 20) { unit = d.unit; drawMark(); drawHover(); } return; }
    if (d.t === 'text') {
      if (typeof d.id !== 'string' || typeof d.text !== 'string' || !slots.has(d.id)) return;
      var list = slots.get(d.id);
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (!el.hasAttribute('data-xk-clip') && el.offsetHeight) {
          el.setAttribute('data-xk-clip', '');
          if (getComputedStyle(el).display === 'inline') { el.style.display = 'inline-block'; el.style.verticalAlign = 'top'; }
          el.style.maxWidth = el.offsetWidth + 'px'; el.style.maxHeight = el.offsetHeight + 'px'; el.style.overflow = 'hidden';
        }
        el.textContent = d.text.slice(0, 2000);
      }
      drawMark(); drawHover();
      return;
    }
    if (d.t === 'recolour') {
      // until the redrawn page arrives: the old hex for the new one wherever the page sets it
      var to = {}, n = 0;
      if (!Array.isArray(d.list)) return;
      d.list.slice(0, 20).forEach(function (p) { if (p && /^#[0-9a-f]{6}$/i.test(p[0]) && /^#[0-9a-f]{6}$/i.test(p[1])) { to[p[0].toLowerCase()] = p[1]; n++; } });
      if (!n) return;
      document.querySelectorAll('[style],[fill],[stroke]').forEach(function (el) {
        ['style', 'fill', 'stroke'].forEach(function (a) {
          var v = el.getAttribute(a);
          if (v && v.indexOf('#') >= 0) el.setAttribute(a, v.replace(/#[0-9a-f]{6}(?![0-9a-f])/gi, function (h) { return to[h.toLowerCase()] || h; }));
        });
      });
      return;
    }
    if (d.t === 'mark') {
      markId = typeof d.id === 'string' && slots.has(d.id) ? d.id : '';
      label = typeof d.label === 'string' ? d.label.slice(0, 80) : '';
      drawMark(); drawHover();
      return;
    }
    if (d.t === 'hover-clear') { hoverId = ''; drawHover(); }
  });
  collect();
  sendSwatches();
  sendDefaults();
  send({ t: 'ready' });
})();`

/** A fresh nonce for one document's script (letters, digits, - and _ only, so it is safe in a CSP source and an attribute). */
export function newNonce() {
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('')
}

/**
 * The page's document for the frame: the server's Content-Security-Policy meta is replaced by the same rules plus one script allowed
 * by nonce (this bridge), the layout CSS added, and the bridge put at the end of the body. Returns '' (fail closed: the stage shows
 * the stock picture) when the document is too big or has no CSP meta to replace.
 */
export function editorDoc(html, css, nonce) {
  if (typeof html !== 'string' || !html || html.length > MAX_DOC_CHARS || typeof nonce !== 'string' || !/^[a-z0-9_-]{8,64}$/i.test(nonce)) return ''
  if (!CSP_META.test(html)) return ''
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">`
  const withCsp = bookWithLayout(html.replace(CSP_META, () => csp), css)
  const script = `<script nonce="${nonce}">${BRIDGE_SOURCE}</script>`
  const at = withCsp.lastIndexOf('</body>')
  return at < 0 ? withCsp + script : withCsp.slice(0, at) + script + withCsp.slice(at)
}

const finite = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < NUM_LIMIT

/**
 * What the app accepts from the frame. The message must come from this frame's window, carry the bridge's tag, and be one of the
 * shapes below; a slot id must be one the kit's registry lists (`isSlot`). Anything else returns null and is ignored: the frame's
 * content is untrusted.
 */
export function readFrameMessage(event, frameWindow, isSlot) {
  if (!event || !frameWindow || event.source !== frameWindow) return null
  const d = event.data
  if (!d || typeof d !== 'object' || d.tag !== FRAME_TAG) return null
  if (d.t === 'ready' || d.t === 'leave') return { t: d.t }
  if (d.t === 'swatches') {
    if (!Array.isArray(d.list)) return null
    const list = []
    for (const row of d.list.slice(0, 200)) {
      if (Array.isArray(row) && typeof row[0] === 'string' && isSlot(row[0]) && typeof row[1] === 'string' && /^#[0-9a-f]{6}$/i.test(row[1])) list.push([row[0], row[1].toLowerCase()])
    }
    return { t: 'swatches', list }
  }
  if (d.t === 'defaults') {
    // The words the page draws for a slot: a known slot id and a string of at most MAX_WORDS letters, else the row is dropped. (Not the
    // slot's own limit: a project's colour names can be longer than the field's limit, and the placeholder must say what is drawn.)
    if (!Array.isArray(d.list)) return null
    const list = []
    for (const row of d.list.slice(0, 200)) {
      if (!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'string' || !row[1] || !isSlot(row[0])) continue
      if (Array.from(row[1]).length > MAX_WORDS) continue
      list.push([row[0], row[1]])
    }
    return { t: 'defaults', list }
  }
  if (typeof d.id !== 'string' || !isSlot(d.id)) return null
  if (d.t === 'hover' || d.t === 'click') return { t: d.t, id: d.id }
  if (d.t === 'rect' && finite(d.x) && finite(d.y) && finite(d.w) && finite(d.h) && d.w >= 0 && d.h >= 0) return { t: 'rect', id: d.id, x: d.x, y: d.y, w: d.w, h: d.h }
  return null
}

// What the app sends: plain data. The words are a string the frame sets with textContent; the label is a string it sets the same way.
export const textMessage = (id, text) => ({ tag: FRAME_TAG, t: 'text', id: String(id), text: String(text) })
export const markMessage = (id, label) => ({ tag: FRAME_TAG, t: 'mark', id: id ? String(id) : '', label: String(label || '') })
export const unitMessage = (unit) => ({ tag: FRAME_TAG, t: 'unit', unit })
export const recolourMessage = (list) => ({ tag: FRAME_TAG, t: 'recolour', list })
export const hoverClear = () => ({ tag: FRAME_TAG, t: 'hover-clear' })

/** Send to the frame; the frame has an opaque origin, so the target origin can only be '*'. Nothing else about the frame is trusted. */
export function postToFrame(frameWindow, message) {
  try { frameWindow?.postMessage(message, '*') } catch { /* the frame has gone */ }
}
