// Toolbook pages. UL1b state: every page is a plain headline page, so the count, order, grounds and Free credit are right from the start.
// Drawn so far: none (cover and palette are plain placeholders in pages1.js; their drawing is the next run). Batches are in BUILD_SPEC section 9.
import { markSvg } from './tokens.js';
import { plain, cover, palette, GROUNDS } from './pages1.js';
import { colourRoles } from './pages2.js';
import { typePage } from './pages3.js';   // icons now lives in pages6.js (Logo batch)
import { imagesPage } from './pages4.js';   // converterPage stays in pages4.js, unwired (id retired)
// Pro batches: each file exports PAGES, owned by one builder at a time.
import { PAGES as P5 } from './pages5.js';
import { PAGES as P6 } from './pages6.js';
import { PAGES as P7 } from './pages7.js';
import { PAGES as P8 } from './pages8.js';
import { PAGES as P9 } from './pages9.js';
import { PAGES as P10 } from './pages10.js';
import { PAGES as P11 } from './pages11.js';
import { PAGES as P12 } from './pages12.js';
import { PAGES as P13 } from './pages13.js';   // FS-L Logo
import { PAGES as P14 } from './pages14.js';   // FS-C Colour and type
import { PAGES as P15 } from './pages15.js';   // FS-E Expression
import { PAGES as P16 } from './pages16.js';   // FS-U1 In use a
import { PAGES as P17 } from './pages17.js';   // FS-U2 In use b
import { PAGES as P18 } from './pages18.js';   // FS-F Files   // Full Scale 1: cover, the four openers and the back cover on the 80 px module grid

// The 34 ids (30 plus the four part openers), in book order (SAAS_PAGE_LIST.md). An id with no function in pages5 to pages11 or below draws as a plain() placeholder.
const IDS = ['construction', 'device', 'art-direction', 'screens', 'merch-events', 'signage', 'cover', 'contents', 'about', 'open-mark', 'mark', 'clear-space', 'mark-grounds', 'misuse', 'icons', 'open-colour', 'palette', 'colour-roles', 'grounds', 'ink-ladder', 'status',
  'type', 'scale', 'iconography', 'app-screen', 'images', 'buttons', 'inputs', 'cards', 'open-expression', 'voice', 'words', 'open-in-use', 'social', 'email', 'slides', 'co-brand', 'code', 'files', 'contact'];

export const hooksFor = () => ({
  mark: (h, fg) => markSvg(h, fg),
  pages: { ...Object.fromEntries(IDS.map((id) => [id, plain(GROUNDS[id] || 'bone')])), cover, palette, 'colour-roles': colourRoles, type: typePage, images: imagesPage, ...P5, ...P6, ...P7, ...P8, ...P9, ...P10, ...P11, ...P12, ...P13, ...P14, ...P15, ...P16, ...P17, ...P18 },
});
