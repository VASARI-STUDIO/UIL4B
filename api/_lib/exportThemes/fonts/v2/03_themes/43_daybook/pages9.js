// Daybook, new pages for any business: labels, stationery, event. PLACEHOLDER STRUCTURE ONLY: each is a titled page (headline, stamp, foot) until its drawing is built.
import { t, frame, page, C } from './tokens.js';

const TITLES = { labels: 'Labels and stickers', stationery: 'Card, letterhead, envelope', event: 'A stand at the Saturday market' };
const NEUTRAL = { labels: 'Labels and stickers', stationery: 'Card, letterhead, envelope', event: 'A stand at an event' };
const titled = (id) => page((P, g, ctx, th) => frame(P, t(P, { f: 'd', x: g.margin, y: 56, w: g.inner, size: 48, line: 52, c: C.rye, h: th.source ? NEUTRAL[id] : TITLES[id] })));
export const labels = titled('labels');
export const stationery = titled('stationery');
export const event = titled('event');
