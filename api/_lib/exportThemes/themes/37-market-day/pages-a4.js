// Theme 37, Market Day: the A4 portrait edition (794 x 1123), all 31 pages. pages-a4a.js draws pages 1 to 16 and the openers, pages-a4b.js pages 18 to 21, 23, 24, 26 to 28, 30 and 31.
// A plain stub stays for any id neither file draws, so every id renders at A4. index.js wires each page in front of its 16:9 twin: a portrait ctx gets this function, a 16:9 ctx keeps its own page.
import { FULL, groundsOf, titleOf, at } from './kit.js';
import { a4a, a4page, L } from './pages-a4a.js';
import { a4b } from './pages-a4b.js';

const stub = (id) => (ctx) => {
  const G = groundsOf(ctx);
  const body = at(L, 76, 640, 56, `<h1 class="h1" style="font-size:56px;line-height:1.1">${ctx.esc(titleOf(id))}</h1>`) + at(L, 150, 560, 16, '<span class="nt">The A4 layout of this page follows.</span>');
  return a4page(ctx, id, G.paper, body).replace('<section ', '<section data-stub="1" ');
};
export const a4 = { ...Object.fromEntries(FULL.map((id) => [id, stub(id)])), ...a4a, ...a4b };
