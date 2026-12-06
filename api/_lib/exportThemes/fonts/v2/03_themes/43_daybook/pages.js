// Daybook pages. CP1 state: every page is a plain titled page (frame, headline, tag) so the count, order and Free credit are right from day one.
// The seven Free pages are drawn in pages1.js (cover, palette, bake-scale, cabinet) and pages2.js (type, menu-board, socials).
import { t, frame, page, C, sv } from './tokens.js';
import { cover, palette, bakeScale, cabinet } from './pages1.js';
import { type, menuBoard, socials } from './pages2.js';
import { contents, who, mark, pairs } from './pages3.js';
import { typeRoles, space, misuse, allergens } from './pages4.js';
import { tagPage, bags, boxes, trays } from './pages5.js';
import { cups, signs, receipt, windowPage } from './pages6.js';
import { uniform, preorder, newsletter, photos } from './pages7.js';
import { rules, files, contact } from './pages8.js';

export const PARTS_NEUTRAL = { titles: {
  cover: 'Cover', contents: 'The book in six parts', who: 'The brand', mark: 'The mark', palette: 'The brand colours', pairs: 'Which colour reads on which', 'bake-scale': 'Five steps of one colour',
  type: 'The typefaces', 'type-roles': 'Type, set as it is used', space: 'Space around the mark', misuse: 'Ways to spoil the mark', cabinet: 'Status labels', allergens: 'Allergens', tag: 'The folio tag',
  bags: 'Bags', boxes: 'Boxes', trays: 'Production sheets', 'menu-board': 'The menu board', cups: 'Cups and sleeves', signs: 'Signs', receipt: 'The receipt', window: 'The window', uniform: 'Uniform',
  socials: 'Posts', preorder: 'Ordering ahead', newsletter: 'The email', photos: 'Photographs and their words', rules: 'The rules sheet', files: 'Files and formats', contact: 'Questions before a print run',
} };

const IDS = ['cover', 'contents', 'who', 'mark', 'palette', 'pairs', 'bake-scale', 'type', 'type-roles', 'space', 'misuse', 'cabinet', 'allergens', 'tag', 'bags', 'boxes', 'trays',
  'menu-board', 'cups', 'signs', 'receipt', 'window', 'uniform', 'socials', 'preorder', 'newsletter', 'photos', 'rules', 'files', 'contact'];

// A page not yet drawn: its title as the one headline (Anybody 48, wide cut), the tag, the foot.
const comingSoon = page((P, g, ctx, th) => {
  const title = ctx.id === 'cover' ? th.brand.name : (th.source ? PARTS_NEUTRAL.titles[ctx.id] : th.titles[ctx.id]) || ctx.title;
  return frame(P, t(P, { f: 'd', x: g.margin, y: 56, w: g.a4 ? g.inner : 600, size: 48, line: 52, c: C.rye, h: title }), { head: ctx.id !== 'cover' });
});

export const hooksFor = () => ({
  mark: (h, fg) => `<svg width="${h * 3}" height="${h}" viewBox="0 0 30 10"><path fill-rule="evenodd" fill="${fg}" d="M0 0H30V10H0Z M3 3.5H5V6.5H3Z"/></svg>`,
  pages: { ...Object.fromEntries(IDS.map((id) => [id, comingSoon])), cover, contents, who, mark, palette, pairs, 'bake-scale': bakeScale, cabinet, type, 'type-roles': typeRoles, space, misuse, allergens, tag: tagPage, bags, boxes, trays, 'menu-board': menuBoard, cups, signs, receipt, window: windowPage, uniform, preorder, newsletter, photos, socials, rules, files, contact },
});
