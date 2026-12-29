import { INK, LOOP_NAMES, LOOP_PALETTES, WHITE } from '../uil4bKit.js'

// THE PHONE DEMO'S FIRST FRAME, as markup with no script behind it. The served page
// (scripts/home-shell.mjs) and the app both draw it until PhoneDemo.jsx arrives and lands on the
// same pixels, so the first screen is never empty. home-hero.css holds the rules the two share.

export const OPEN = 'M208 80H96V56a32 32 0 0 1 32-32c15.37 0 29.2 11 32.16 25.59a8 8 0 0 0 15.68-3.18C171.32 24.15 151.2 8 128 8a48.05 48.05 0 0 0-48 48v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16m0 128H48V96h160z'
export const SHUT = 'M208 80h-32V56a48 48 0 0 0-96 0v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16M96 56a32 32 0 0 1 64 0v24H96Z'
export const TABS = ['Palette', 'Icons', 'Type', 'Export']
export const PAUSE = 'M3 2h2.500v10H3zM8.500 2H11v10H8.500z'

// The dark ink on these, white on the rest: what PhoneDemo.jsx works out from the contrast.
const ink = (hex) => (['Teal', 'Lime', 'Mint'].includes(LOOP_NAMES[hex]) ? INK : WHITE)

export const DEMO_STILL = `<div class="phd-bar"><div>${TABS.map((t, i) => `<span${i ? '' : ' data-on'}>${t}</span>`).join('')}</div><span class="phd-pause"><svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="${PAUSE}"></path></svg></span></div><div class="phd-view"><div class="phd-cols">${LOOP_PALETTES[0].map((hex, i) => `<span style="background:${hex};color:${ink(hex)}"><svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor"><path d="${i ? OPEN : SHUT}"></path></svg><span><b>${LOOP_NAMES[hex]}</b><code>${hex.slice(1)}</code></span></span>`).join('')}</div></div>`
