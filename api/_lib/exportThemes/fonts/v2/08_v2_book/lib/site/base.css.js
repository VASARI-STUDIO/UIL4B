// The shared shell CSS of the Website format. One file for every system: grid, plates, reader, rows, downloads, tokens.
// A system's own look comes from its site object (systems/<name>.js); this file is the neutral version of it.
// Motion tokens (craft): one easing, 120/150/180/240/360 ms. Only transform and opacity move. No transition: all.
// z-index scale: bar 10, scrim 15, rail sheet 20. Nothing else stacks.

// The part of the Book's own CSS (doc.js BASE_CSS) that a page needs to draw. Copied because BASE_CSS is not exported; no @page or body rules.
export const BOOK_CSS = `
.pg{position:relative;overflow:hidden;flex:none;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.a,.t,.lg{position:absolute}
.t{overflow-wrap:normal}
svg{display:block;overflow:visible}
.btn{position:absolute;display:flex;align-items:center;justify-content:center;white-space:nowrap}
.ring::before{content:"";position:absolute;inset:-1px;padding:1.5px;border-radius:inherit;background:conic-gradient(from 140deg,var(--ring,#888,#888));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
`;

export function baseCss({ T, theme, site }) {
  const F = theme.fonts, hair = site.hair || T.hair, card = site.card || '#FFFFFF';
  const d64 = theme.type.track(64), d48 = theme.type.track(48), d32 = theme.type.track(32);
  return `
:root{--g:${T.ground};--ink:${T.ink};--quiet:${T.quiet};--hair:${hair};--wash:${T.wash};--card:${card};--fd:${F.display};--fb:${F.body};--fm:${F.mono};--rbtn:min(${theme.radius && theme.radius.pill != null ? theme.radius.pill : 999}px,8px);--rcard:${theme.radius && theme.radius.card != null ? theme.radius.card : 12}px;
--ease-out:cubic-bezier(0.23,1,0.32,1);--t1:120ms;--t2:150ms;--t3:180ms;--t4:240ms;--t5:360ms}
*{box-sizing:border-box;margin:0;padding:0}
html{background:var(--g);color:var(--ink);font:400 16px/24px var(--fb);-webkit-text-size-adjust:100%;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
html:not(.ready) body{visibility:hidden}
body{display:grid;grid-template-columns:256px minmax(0,1fr);min-height:100vh}
a{color:inherit}
button,select,input{font:inherit;color:inherit}
button{cursor:pointer;background:none;border:0}
ul{list-style:none}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.lb{font:500 12px/16px var(--fb);color:var(--quiet)}
.mono{font:400 12px/16px var(--fm)}
.skip{position:absolute;left:8px;top:-64px;z-index:30;background:var(--g);padding:8px 16px;border:1px solid var(--hair)}
.skip:focus{top:8px}

.pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:0 20px;border:1px solid var(--hair);border-radius:var(--rbtn);font:500 14px/20px var(--fb);text-decoration:none;white-space:nowrap;color:var(--ink);transition:border-color var(--t2) var(--ease-out),background-color var(--t2) var(--ease-out)}
.pill.sm{min-height:32px;padding:0 16px}
.pill.pri{background:var(--ink);color:var(--g);border-color:var(--ink)}
.ring{position:relative}
.tl{display:inline-flex;align-items:center;min-height:32px;padding:0 8px;border:1px solid transparent;border-radius:var(--rbtn);font:500 14px/20px var(--fb);color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--quiet);white-space:nowrap;transition:border-color var(--t2) var(--ease-out),color var(--t2) var(--ease-out)}
@media(hover:hover){.tl:hover{border-color:var(--ink)}.railfoot .tl:hover{color:var(--ink)}}

/* rail */
#rail{position:sticky;top:0;height:100vh;overflow-y:auto;overscroll-behavior:contain;border-right:1px solid var(--hair);padding:0 24px;display:flex;flex-direction:column;gap:32px;background:var(--g)}
.rh{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;z-index:1;background:var(--g);padding:32px 0 16px;margin-bottom:-16px}
.brand{display:flex;align-items:center;gap:12px;min-height:32px;text-decoration:none;font:500 16px/24px var(--fb)}
.secs{position:relative}
.row{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:36px;color:var(--quiet);text-decoration:none;font-size:14px;line-height:20px}
.row .n,.row .rg{font:400 12px/16px var(--fm)}
.row{padding:0 8px;margin:0 -8px;border-radius:min(var(--rcard),8px)}
.row:hover,.row[aria-current]{color:var(--ink)}
.row[aria-current]{background:var(--wash)}
.row[aria-current] .nm{font-weight:500}
.pgs{display:none}
li.cur>.pgs{display:block}
.pgs .row{grid-template-columns:32px minmax(0,1fr)}
.nn .secs>li>.row{grid-template-columns:minmax(0,1fr) auto}
.nn .pgs .row{grid-template-columns:minmax(0,1fr)}
.railfoot{margin-top:auto;display:flex;flex-direction:column;gap:8px;padding:16px 0 max(24px,env(safe-area-inset-bottom));border-top:1px solid var(--hair);position:sticky;bottom:0;z-index:1;background:var(--g)}
.railfoot .tl{justify-content:flex-start;align-self:flex-start;margin-left:-8px;color:var(--quiet)}
.railfoot .dlk[aria-current]{border-color:var(--ink)}
.railfoot .row{grid-template-columns:minmax(0,1fr) auto}
.bar{display:none;position:fixed;top:0;left:0;right:0;height:56px;align-items:center;justify-content:space-between;padding:0 16px;background:var(--g);border-bottom:1px solid var(--hair);z-index:10}
#scrim{display:none}
.cn{display:none}

/* views */
#app{padding:48px 48px 96px;min-width:0;outline:0}
body[data-v=index] #book,body[data-v=index] #v-dl,body[data-v=book] #v-index,body[data-v=book] #v-dl,body[data-v=dl] #v-index,body[data-v=dl] #book{display:none}
.pgw[hidden],.endnav[hidden]{display:none}
.h1{font:500 64px/68px var(--fd);letter-spacing:${d64}em}
.h1 span{display:block}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

/* index: the sheet */
#v-index{--k:${(213.33 / 1280).toFixed(4)}}
.srow{display:grid;grid-template-columns:clamp(224px,calc(15.4vw + 66px),320px) minmax(0,1fr);column-gap:32px;position:relative;padding-top:24px;margin-top:64px}
.hero{display:block;margin:-48px -48px 0;text-decoration:none}
.hf{display:block;position:relative;width:100%;aspect-ratio:16/9;overflow:hidden}
.hf .stage{position:absolute;left:0;top:0;display:block;width:1280px;height:720px;transform:scale(var(--kh,1));transform-origin:0 0}
.hero+.srow{margin-top:48px}
.srow::before{content:"";position:absolute;left:0;right:0;top:0;height:1px;background:var(--hair);transform-origin:0 50%}
.slab{display:flex;flex-direction:column;gap:8px;align-items:flex-start;container-type:inline-size;min-width:0}
.slab .rng{white-space:nowrap}
.sh{font:inherit;min-width:0}
.slab .num:empty{display:none}
.sname{display:block;font:500 clamp(28px,14cqw,44px)/1.1 var(--fd);letter-spacing:${d48}em;text-decoration:none;overflow-wrap:break-word}
.plates{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 16px;align-items:start}
.plate{display:block;position:relative;text-decoration:none;border-radius:var(--rcard)}
.pf{display:block;position:relative;aspect-ratio:16/9;overflow:hidden;contain:strict;content-visibility:auto;contain-intrinsic-size:auto 120px}
.pf .stage{position:absolute;left:0;top:0;display:block;width:1280px;height:720px;transform:scale(var(--k));transform-origin:0 0}
.plate .hov{position:absolute;left:-4px;right:-4px;top:-4px;aspect-ratio:16/9;border:1px solid var(--ink);border-radius:calc(var(--rcard)*1.25);opacity:0;pointer-events:none;transition:opacity var(--t2) var(--ease-out)}
.cap{display:flex;gap:8px;margin-top:8px;font:400 14px/20px var(--fb);color:var(--ink)}
.cap .no{font:400 12px/20px var(--fm);color:var(--quiet);min-width:24px}
@media(hover:hover){.plate:hover .hov{opacity:1}}

/* the deal (motion 1): once per session, only what is in view */
@keyframes deal{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes draw{from{transform:scaleX(0)}to{transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
.deal .srow.dr::before{animation:draw var(--t5) var(--ease-out) var(--rd,0ms) both}
.deal .plate.dp{animation:deal var(--t4) var(--ease-out) var(--d,0ms) both}
@media(prefers-reduced-motion:reduce){.deal .srow.dr::before,.deal .plate.dp{animation:fade var(--t2) linear both;animation-delay:0ms}.pill,.tl,.cp{transition:none}}

/* reader */
#book{--k:1}
.pgw{scroll-margin-top:48px;margin-bottom:64px}
.sbox{display:block;width:calc(1280px*var(--k));height:calc(720px*var(--k));overflow:hidden;position:relative}
.sbox .stage{display:block;width:1280px;height:720px;transform:scale(var(--k));transform-origin:0 0}
.full{display:inline-flex;margin:12px 0 0 -8px}
.sbtn{display:none;position:absolute;inset:0;width:100%;height:100%;border-radius:0;cursor:zoom-in}
.sbtn:focus-visible{outline-offset:-4px;box-shadow:inset 0 0 0 6px var(--g)}
.meta{margin-top:16px}
.ttl{display:flex;align-items:center;gap:12px;min-height:32px}
.ttl .no{font:400 12px/16px var(--fm);color:var(--quiet);min-width:24px}
.ttl h2{font:500 16px/24px var(--fb)}
.ttl .cl{margin-left:auto;margin-right:-8px}
.facts{margin-top:16px;max-width:928px;border-top:1px solid var(--hair)}
.fg{font:500 12px/16px var(--fb);color:var(--quiet);padding:16px 0 8px}
.fx{display:grid;grid-template-columns:224px minmax(0,1fr) auto;gap:16px;align-items:center;min-height:48px;padding:8px 0;border-bottom:1px solid var(--hair)}
.fk{font:400 14px/20px var(--fb);color:var(--quiet);min-width:0;overflow-wrap:anywhere}
.fv{font:400 12px/16px var(--fm);display:grid;grid-template-columns:repeat(var(--cols,1),minmax(0,1fr));gap:8px 16px;align-items:center;min-width:0}
.fv .t14{font:400 14px/20px var(--fb)}
.ch{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.ch .val{overflow-wrap:anywhere}
.ramp{display:flex;gap:2px}
.ramp i{display:block;flex:1;height:24px;border:1px solid var(--hair)}
.cl[hidden]{display:none}
.cp .c1{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--quiet)}
.cp{display:inline-grid;min-height:32px;padding:0 8px;border:1px solid transparent;border-radius:var(--rbtn);font:500 12px/16px var(--fb);color:var(--ink);align-items:center;justify-items:center;white-space:nowrap;transition:border-color var(--t2) var(--ease-out)}
.cp span{grid-area:1/1;transition:opacity var(--t2) linear}
.cp .c2{opacity:0}
.cp.done .c1{opacity:0}.cp.done .c2{opacity:1}
@media(hover:hover){.cp:hover{border-color:var(--ink)}}
.endnav{display:flex;justify-content:space-between;gap:24px;margin-top:48px;padding-top:16px;border-top:1px solid var(--hair)}
.endnav a{text-decoration:none;min-height:32px;display:inline-flex;flex-direction:column;align-items:flex-start;justify-content:center}
.endnav .nx{text-align:right;align-items:flex-end}
.endnav .mono{color:var(--quiet)}
.endnav a:hover{text-decoration:underline}
.endnav .nx{margin-left:auto}
.tool{display:flex;flex-wrap:wrap;gap:16px 24px;align-items:flex-end;padding:16px 0;border-bottom:1px solid var(--hair)}
.tool label{display:flex;flex-direction:column;gap:4px}
.tool select,.tool input{min-height:40px;border:1px solid var(--hair);background:var(--card)}
.tool input{min-width:min(100%,320px)}
.tool .tr{display:flex;align-items:center;gap:16px;min-height:40px}
.tool .sw{display:inline-flex;align-items:center;justify-content:center;width:56px;height:40px;border:1px solid var(--hair);font:500 24px/32px var(--fd)}
.sample{overflow-wrap:anywhere;font-family:var(--fd);font-weight:500;line-height:1.05;padding:12px 0;border-bottom:1px solid var(--hair);min-height:1.2em}
.sample.s48{font-size:48px;letter-spacing:${d48}em}
.sample.s96{font-size:96px;letter-spacing:${d48}em}

/* downloads */
.dl .h1{margin-bottom:48px}
.grp{margin-top:48px}
.gh{font:500 24px/32px var(--fd);padding-bottom:12px}
.file{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1.5fr) 112px 112px;gap:8px 16px;align-items:center;min-height:56px;padding:8px 0;border-top:1px solid var(--hair)}
.file:last-child{border-bottom:1px solid var(--hair)}
.fn{font:400 16px/24px var(--fb);overflow-wrap:anywhere}
.fb{justify-self:end}
.fb.tl{margin-right:-8px}
.fb.lb{text-align:right}
.made{margin-top:96px}
.made a{text-decoration:none}

/* full size overlay */
#ov{border:0;padding:0;width:100vw;max-width:none;height:100dvh;max-height:none;background:var(--g);color:var(--ink);overflow:hidden}
#ov[open]{display:flex;flex-direction:column}
#ov::backdrop{background:var(--g)}
#ov .obar{flex:none;display:flex;flex-wrap:nowrap;align-items:center;gap:8px;min-height:56px;padding:env(safe-area-inset-top) max(8px,env(safe-area-inset-right)) 0 max(8px,env(safe-area-inset-left));border-bottom:1px solid var(--hair);white-space:nowrap}
#ov .obar button{min-width:44px;min-height:44px;padding:0 16px;border-radius:min(var(--rcard),8px);font:500 14px/20px var(--fb);color:var(--ink);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--quiet)}
#ov .obar button[aria-pressed=true]{background:var(--wash);text-decoration:none}
#ov .obar .x{margin-left:auto}
@media(hover:hover){#ov .obar button:hover{text-decoration-color:var(--ink)}}
#ov .pan{flex:1;min-height:0;display:flex;padding:16px;overflow:auto;overscroll-behavior:contain}
#ov[data-m=fit] .pan{overflow:hidden}
#ov .pan:focus-visible{outline-offset:-4px}
#ov .rot{display:none;flex:none;padding:8px 16px 0}
#ov .rot span{display:none}
#ov .obar button[hidden]{display:none}
@media(orientation:portrait) and (max-width:599px){#ov .rot{display:block}#ov[data-m=fit] .r1,#ov:not([data-m=fit]) .r2{display:inline}#ov[data-yf] .pan{overflow-y:hidden}}
#ov .big{flex:none;margin:auto;position:relative;overflow:hidden;width:calc(1280px*var(--ok,1));height:calc(720px*var(--ok,1));outline:1px solid var(--hair)}
#ov .big>.pg{transform:scale(var(--ok,1));transform-origin:0 0}
@media(prefers-reduced-motion:reduce){#ov,#ov *{transition:none!important;animation:none!important}}

@media(max-width:1023px){
body{grid-template-columns:minmax(0,1fr);padding-top:56px}
.bar{display:flex}
.cn{display:inline-flex}
#rail{position:fixed;top:0;left:0;bottom:0;height:auto;width:320px;z-index:20;transform:translateX(-100%);visibility:hidden;transition:transform var(--t4) var(--ease-out),visibility 0s linear var(--t4)}
#rail.open{transform:none;visibility:visible;transition:transform var(--t4) var(--ease-out)}
#scrim{position:fixed;inset:0;z-index:15;background:var(--ink);opacity:.4}
body.nav #scrim{display:block}
#app{padding:32px 32px 96px}
.pgw{scroll-margin-top:88px}
.h1{font-size:48px;line-height:52px;letter-spacing:${d48}em}
.srow{grid-template-columns:minmax(0,1fr);row-gap:16px}
.slab{flex-direction:row;align-items:baseline;gap:16px}
.slab .rng{margin-left:auto}
.slab .num{display:block;min-width:32px}
.slab .num:empty{display:block}
.row,.pgs .row{min-height:44px}
.pill,.pill.sm,.cp,.tl{min-height:44px}
.cp,.tl{min-width:44px;justify-content:center}
.tool select,.tool input,.tool .tr{min-height:44px}
.made{display:flex}
.made a{display:inline-flex;align-items:center;min-height:44px;margin:-14px 0}
.fx{min-height:56px;grid-template-columns:minmax(0,1fr) auto;gap:4px 16px}
.fk{grid-column:1/-1}
.ttl{min-height:44px}
.endnav a{min-height:44px}
.sbtn{display:block}
}
@media(max-width:599px){
#rail{width:100%}
#app{padding:24px 16px 120px}
.pgw{scroll-margin-top:80px}
.h1{font-size:40px;line-height:44px}
.sname{font-size:clamp(28px,8.6vw,36px);line-height:1.1;letter-spacing:${d32}em}
.srow{margin-top:48px}
.plates{grid-template-columns:minmax(0,1fr);gap:20px}
.hero{margin:-24px -16px 0}
.fx{grid-template-columns:minmax(0,1fr) auto;gap:4px 16px}
.fk{grid-column:1/-1}
.fv{grid-template-columns:minmax(0,1fr)}
.file{grid-template-columns:minmax(0,1fr) auto;row-gap:4px}
.file .fu{grid-column:1/-1;order:2}
.file .ff{order:1}
.sample.s96{font-size:clamp(56px,18vw,96px)}
.sample.s48{font-size:clamp(32px,12vw,48px)}
.endnav{position:fixed;left:0;right:0;bottom:0;height:calc(56px + env(safe-area-inset-bottom));padding:0 16px env(safe-area-inset-bottom);margin:0;border-top:1px solid var(--hair);background:var(--g);align-items:center;z-index:10}
.endnav a{min-height:56px}
}
@media print{
@page{size:1280px 720px;margin:0}
html{background:none}
body{display:block;padding:0}
html:not(.ready) body{visibility:visible}
#rail,.bar,#scrim,#v-index,#v-dl,.meta,.full,.sbtn,#ov,.endnav,.made,.vh{display:none!important}
#book{display:block!important;--k:1!important}
.pgw{display:block!important;margin:0;break-after:page}
.sbox{width:1280px;height:720px}
}
`;
}
