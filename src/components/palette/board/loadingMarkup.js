// The Palette page's placeholder: the toolbar and dock as they will be, with
// quiet flat colours between. One string, so the served page (written at build
// time) and the in-app fallback draw the same thing. No app CSS is assumed.
const icon = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
const BACK = icon('M20 12H4m6-6-6 6 6 6')
const PLUS = icon('M12 5v14M5 12h14')
const UNDO = icon('M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2')
const REDO = icon('m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h2')
const DOTS = icon('M5 12h.01M12 12h.01M19 12h.01').replace('1.6', '2.4')
const ROLL = icon('M3 7h3c5 0 7 10 12 10h3m-3-3 3 3-3 3M3 17h3c2 0 3.5-1.5 4.5-3M13.500 10c1-1.5 2.5-3 4.5-3h3m-3-3 3 3-3 3')

const b = (cls, html) => `<span class="plk-b ${cls}">${html}</span>`
const sliders = ['Hue', 'Saturation', 'Lightness', 'Temperature']
  .map((n, i) => `<span class="plk-sl"><span>${n}<span>${i ? '0' : '0°'}</span></span><i></i></span>`).join('')

export const LOADING_HTML = `<div class="plk" aria-hidden="true">
<div class="plk-bar">${b('plk-back', `${BACK}<em>All tools</em>`)}${b('plk-seed', '<span>Start from</span><i class="plk-dot"></i>')}${b('plk-wide plk-sys', 'System Auto')}${b('plk-ic', `${PLUS}<em>Add colour</em>`)}${b('plk-ic plk-off', UNDO)}${b('plk-ic plk-off', REDO)}${b('plk-out plk-nph', `${ROLL}Randomise`)}<span class="plk-gap"></span>${b('', 'Explore')}${b('plk-wide plk-vis', 'Vision')}${b('plk-ic', DOTS)}${b('plk-out plk-nph', 'Preview')}${b('plk-fill plk-nph', 'Save or share')}</div>
<div class="plk-board"><i></i><i></i><i></i><i></i><i></i></div>
<div class="plk-dock"><strong>All 5 colours</strong>${sliders}</div>
<div class="plk-foot">${b('plk-out', 'Adjust all')}${b('plk-out', `${ROLL}Randomise`)}${b('plk-fill', 'Save or share')}</div>
</div>`

export const LOADING_CSS = `.plk{--plk-g:#F5F5F2;--plk-i:#121418;--plk-l:#C0BDB0;display:flex;flex-direction:column;height:calc(100dvh - var(--chrome-h,56px));overflow:hidden;background:var(--plk-g);color:var(--plk-i);font:500 14px/20px Switzer,'Switzer Fallback',Arial,system-ui,sans-serif;text-align:left}
html[data-theme="dark"] .plk{--plk-g:#060607;--plk-i:#EFEEEA;--plk-l:#303136}
.plk *{box-sizing:border-box}.plk em{font-style:normal}.plk i{display:block;font-style:normal}
.plk-bar{flex:none;display:flex;align-items:center;gap:4px;height:52px;padding:0 16px 0 12px;overflow:hidden;white-space:nowrap}
.plk-b{display:inline-flex;flex:none;align-items:center;justify-content:center;gap:8px;height:36px;padding:0 12px;border:1px solid transparent;border-radius:99px}
.plk-out{padding:0 16px;border-color:var(--plk-l)}.plk-fill{padding:0 18px;background:var(--plk-i);color:var(--plk-g);font-weight:600}
.plk-dot{width:18px;height:18px;border-radius:50%;background:rgba(127,127,127,.35)}
.plk-off{opacity:.4}
.plk-gap{flex:1 0 0}
.plk-board{flex:1;min-height:0;display:flex;gap:1px}
.plk-board i{flex:1;background:rgba(127,127,127,.14)}
.plk-dock{flex:none;display:flex;align-items:center;height:100px;background:var(--plk-g)}
.plk-dock strong{width:20%;padding:0 24px;font-size:15px;font-weight:600}
.plk-sl{flex:1;min-width:0;padding:0 24px}.plk-sl>span{display:flex;justify-content:space-between;margin-bottom:8px}.plk-sl i{height:14px;border-radius:99px;background:rgba(127,127,127,.3)}
.plk-foot{display:none}
@media(max-width:1299.98px){.plk-vis{display:none}}@media(max-width:1219.98px){.plk-back em{display:none}}@media(max-width:1159.98px){.plk-ic em{display:none}}@media(max-width:1049.98px){.plk-sys{display:none}}
@media(max-width:1279.98px){.plk-dock{flex-wrap:wrap;align-content:center;gap:8px 24px;height:140px;padding:0 24px}.plk-dock strong{width:100%;height:44px;padding:0;line-height:44px}.plk-sl{padding:0}}
@media(max-width:1023.98px){.plk-board{flex-direction:column}.plk-wide,.plk em{display:none}.plk-bar{gap:2px;padding:0 10px 0 8px}.plk-b{height:44px;padding:0 6px}.plk-ic{width:44px;padding:0}.plk-out{padding:0 10px}.plk-fill{padding:0 10px}}
@media(max-width:767.98px){.plk{height:calc(100dvh - var(--chrome-h,56px) - var(--tabbar-h,63px))}.plk-back,.plk-nph,.plk-dock{display:none}.plk-bar{justify-content:space-between;padding:0 6px}.plk-gap{display:none}
.plk-foot{flex:none;display:grid;grid-template-columns:101fr 129fr 120fr;gap:8px;padding:8px 12px}.plk-foot .plk-b{display:inline-flex;padding:0 4px;font-size:15px;font-weight:600}.plk-foot .plk-nph{display:inline-flex}.plk-foot svg{flex:none}}
@media(max-width:374.98px){.plk-seed{width:44px;padding:0}.plk-seed span{display:none}.plk-foot{grid-template-columns:minmax(auto,101fr) minmax(auto,129fr) minmax(auto,120fr)}.plk-foot{gap:4px;padding:8px 6px}.plk-foot .plk-b{gap:4px;padding:0 2px;font-size:14px;white-space:nowrap}}`
