// Foundry's site object (SPEC 4). It lives here for the pilot and moves into 03_themes/38_foundry later.
// Device: the app's sidebar. Rows 36 tall with hairlines, number in mono, range right-aligned; the current row is filled.
// css(T, theme) gets the tones of the ground and the theme, and uses only Foundry's own hex and faces.
export const site = {
  ground: '#F5F5F2',
  hair: '#DAD8CF',            // Foundry's line colour (theme.roles.light.border)
  card: '#FFFFFF',
  label: 'plain',
  downloads: 'pills, one primary with the chroma ring',
  css(T, theme) {
    const R = theme.radius;
    return `
.pf{background:var(--card);border-radius:${R.card}px}
.pf::after{content:"";position:absolute;inset:0;border:1px solid var(--hair);border-radius:${R.card}px;pointer-events:none}
.sname{font-weight:500}
@media (min-width:1024px){.row{min-height:36px}}
.secs>li>.row{border-bottom:1px solid var(--hair);border-radius:0}
.secs>li>.row .nm{font-size:14px}
li.cur>.row .nm{font-weight:500}
.pgs .row{padding-left:16px;border-bottom:0}
@media (min-width:1024px){.pgs .row{min-height:32px}}
.pgs{margin:0 0 8px}
.pill{border-radius:var(--rbtn);font-weight:500}
.pill.pri{background:#16171A;color:#F5F5F2;border-color:transparent;isolation:isolate}
.pill.pri.ring{position:relative}
.pill.out{background:transparent;border:1px solid var(--hair)}
.pill.out:hover{border-color:var(--ink)}
.dl .gh{font-weight:500;letter-spacing:${theme.type.track(24)}em}
.file{border-bottom:1px solid var(--hair)}
.tool select{border-radius:var(--rbtn);border:1px solid var(--hair);background:var(--card);padding:0 16px}
.tool input{border-radius:var(--rbtn);border:1px solid var(--hair);background:var(--card);padding:0 20px}
`;
  },
};
