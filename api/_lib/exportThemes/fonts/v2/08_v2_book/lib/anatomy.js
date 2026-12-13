// The shared page anatomy of the v2 Book (SPEC section 1). Every number the five systems share lives here, and nowhere else,
// so the themes cannot drift. 16:9 is 1280 x 720; A4 portrait is 794 x 1123 (96 dpi).

const BASE = { baseline: 8, headY: 72, headBase: 60, liveTop: 96, footBase: 0, label: { size: 12, line: 16 } };

export const WIDE = {
  ...BASE, key: 'wide', w: 1280, h: 720,
  margin: 48, cols: 12, colW: 84, gutter: 16, step: 100,           // 12 x 84 + 11 x 16 = 1184 = 1280 - 96
  rows: 6, rowH: 72, rowGap: 24, rowStep: 96,                        // row r top = 96 + 96r
  liveBottom: 648, footY: 672, footBase: 700,
  titleCol: 3, footMidCol: 6,                                        // title at x 348; foot middle at x 648
  body: { size: 16, line: 24 }, lead: { size: 24, line: 32 },
  displayScale: 1, textCols: 4,                                      // body copy sits in a span of 4 columns (384 px)
};
export const A4 = {
  ...BASE, key: 'a4', w: 794, h: 1123,
  margin: 40, cols: 6, colW: 104, gutter: 18, step: 122,            // 6 x 104 + 5 x 18 = 714 = 794 - 80
  rows: 8, rowH: 98, rowGap: 24, rowStep: 122,                       // row r top = 96 + 122r
  liveBottom: 1048, footY: 1072, footBase: 1100,
  titleCol: 2, footMidCol: 3,                                        // title at x 284; foot middle at x 406
  body: { size: 15, line: 24 }, lead: { size: 22, line: 32 },
  displayScale: 0.62, textCols: 2,
};

// the display steps of 16:9 (SPEC 1.4); A4 takes the 16:9 value x 0.62, rounded to 8
export const DISPLAY_STEPS = [48, 64, 96, 144, 240, 400];
const r8 = (n) => Math.round(n / 8) * 8;

export const isA4 = (ctx) => !!ctx.size && ctx.size.h > ctx.size.w;

// The grid of one render: ctx -> measures and the little functions pages place things with.
export function geom(ctx) {
  const S = isA4(ctx) ? A4 : WIDE;
  const g = {
    ...S, a4: S.key === 'a4',
    right: S.w - S.margin, inner: S.w - 2 * S.margin,
    col: (n) => S.margin + S.step * n,                              // left edge of column n (from 0)
    span: (k) => S.step * k - S.gutter,                             // width of k columns
    row: (r) => S.liveTop + S.rowStep * r,                          // top of row r
    rowsH: (n) => n * S.rowH + (n - 1) * S.rowGap,                  // height of n rows including their gutters
    display: (size16) => (S.key === 'a4' ? r8(size16 * S.displayScale) : size16),
    titleX: S.margin + S.step * S.titleCol, footMidX: S.margin + S.step * S.footMidCol,
  };
  // A 16:9 block is written as columns c..c+k-1 of twelve. On A4 the same block maps by pairs: 16:9 columns 0-1 are A4 column 0, so
  // columns 4 to 11 become A4 columns 2 to 5. Returns the block's x and width in this size.
  g.cb = (c, k) => {
    if (S.key === 'wide') return { x: g.col(c), w: g.span(k) };
    const c0 = Math.floor(c / 2), c1 = Math.ceil((c + k) / 2);
    return { x: g.col(c0), w: g.span(c1 - c0) };
  };
  return g;
}
