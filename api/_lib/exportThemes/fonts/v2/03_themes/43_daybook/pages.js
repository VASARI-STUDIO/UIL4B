// Daybook pages. The seven Free pages are drawn in pages1.js (cover, palette, tone-scale, status) and pages2.js (type, price-board, socials).
// Page ids are the working day's: Open, Set up, Make, Hand over, Tell, Close. The drawing functions keep their first names (toneScale draws the tone scale, statusPage the status page).
import { t, frame, page, C } from './tokens.js';
import { cover, palette, toneScale, statusPage } from './pages1.js';
import { type, menuBoard, socials } from './pages2.js';
import { contents, who, mark, pairs } from './pages3.js';
import { typeRoles, space, misuse } from './pages4.js';
import { tagPage, bags, boxes, trays } from './pages5.js';
import { cups, signs, receipt, windowPage } from './pages6.js';
import { uniform, preorder, newsletter } from './pages7.js';
import { rules, files, contact } from './pages8.js';
import { labels, stationery, event } from './pages9.js';

export const PARTS_NEUTRAL = { titles: {
  cover: 'Cover', contents: 'The book in six parts', who: 'The brand', mark: 'The mark', palette: 'The brand colours', pairs: 'Which colours read on a label', 'tone-scale': 'Five steps of one colour',
  type: 'The typefaces', 'type-roles': 'Type, set as it is used', space: 'Space around the mark', misuse: 'Ways to spoil the mark', stamp: 'The stamp', status: 'Open, busy, closed', labels: 'Labels and stickers',
  bags: 'Bags and mailers', boxes: 'Packaging', 'job-sheet': 'The order or job sheet', 'price-board': 'Prices and services', receipt: 'Receipt and invoice', stationery: 'Card, letterhead, envelope',
  merch: 'Cup, tote and tee', uniform: 'Name badge and workwear', signs: 'Signs', window: 'Door and window', socials: 'Posts', booking: 'Booking and ordering ahead', newsletter: 'The email',
  event: 'A stand at an event', rules: 'The rules sheet', files: 'Files and formats', contact: 'Questions before a print run',
} };

const IDS = ['cover', 'contents', 'who', 'mark', 'palette', 'pairs', 'tone-scale', 'type', 'type-roles', 'space', 'misuse', 'stamp', 'status', 'labels', 'bags', 'boxes', 'job-sheet',
  'price-board', 'receipt', 'stationery', 'merch', 'uniform', 'signs', 'window', 'socials', 'booking', 'newsletter', 'event', 'rules', 'files', 'contact'];

// A page not yet drawn: its title as the one headline (Anybody 48, wide cut), the stamp, the foot.
const comingSoon = page((P, g, ctx, th) => {
  const title = ctx.id === 'cover' ? th.brand.name : (th.source ? PARTS_NEUTRAL.titles[ctx.id] : th.titles[ctx.id]) || ctx.title;
  return frame(P, t(P, { id: 'title', f: 'd', x: g.margin, y: 56, w: g.a4 ? g.inner : 600, size: 48, line: 52, c: C.iron, h: title }), { head: ctx.id !== 'cover' });
});

export const hooksFor = () => ({
  mark: (h, fg) => `<svg width="${h * 3}" height="${h}" viewBox="0 0 30 10"><path fill-rule="evenodd" fill="${fg}" d="M0 0H30V10H0Z M3 3.5H5V6.5H3Z"/></svg>`,
  pages: { ...Object.fromEntries(IDS.map((id) => [id, comingSoon])), cover, contents, who, mark, palette, pairs, 'tone-scale': toneScale, status: statusPage, type, 'type-roles': typeRoles, space, misuse,
    stamp: tagPage, labels, bags, boxes, 'job-sheet': trays, 'price-board': menuBoard, receipt, stationery, merch: cups, uniform, signs, window: windowPage, socials, booking: preorder, newsletter, event, rules, files, contact },
});
