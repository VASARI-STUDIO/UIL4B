// The tool pictures. 120 by 80, one footprint for all of them: 92 by 56, centred. Corners 6,
// lines 1.8, hairlines 1, and one flat edge of shade under each sheet of paper. `small` drops
// lettering that would be too fine to read in a picture under 190px wide.

import { useId, useSyncExternalStore } from 'react'
import { at, grow, lch, on, ramp, ratio, toHex } from './coverArt'
import { LETTERS } from './letterShapes'
import './toolPictures.css'

const AP = 'var(--ap)'
const AL = 'var(--al)'
const AI = 'var(--ai)'
const AS = 'var(--as)'
const fam = (f) => (f ? `'${f}',Switzer,sans-serif` : 'Switzer,sans-serif')

const watchTheme = (changed) => {
  if (typeof MutationObserver === 'undefined') return () => {}
  const watch = new MutationObserver(changed)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => watch.disconnect()
}
const isDark = () => document.documentElement.dataset.theme === 'dark'

const R = ({ x, y, w, h, f, r = 0, ...more }) => <rect x={x} y={y} width={Math.max(0, w)} height={Math.max(0, h)} rx={r} fill={f} {...more} />
const Disc = ({ x, y, r, f, ...more }) => <circle cx={x} cy={y} r={r} fill={f} {...more} />
const P = ({ d, s = 'none', w = 1.8, f = 'none', ...more }) => <path d={d} fill={f} stroke={s} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...more} />
const Fill = ({ d, f }) => <P d={d} f={f} w={0} />
const T = ({ x, y, z, f = fam(), w, c, a = 'start', ls = 0, children }) => <text x={x} y={y} fontSize={z} fontFamily={f} fontWeight={w} fill={c} textAnchor={a} letterSpacing={ls * z}>{children}</text>
// Letters in another typeface, as outlines. `z` is the type size; `a` centres them on x.
const Shape = ({ x, y, z, id, c, a }) => {
  const [width, d] = LETTERS[id]
  return <path transform={`translate(${a === 'middle' ? x - (width * z) / 200 : x} ${y}) scale(${z / 100})`} d={d} fill={c} />
}
const Sheet = ({ x, y, w, h, dark, r = 6, f = AP }) => (
  <>
    <R x={x} y={y + 1.2} w={w} h={h} f="var(--ash)" r={r} />
    {f === AP && dark ? <R x={x + 0.5} y={y + 0.5} w={w - 1} h={h - 1} f={f} r={r - 0.5} stroke={AL} /> : <R x={x} y={y} w={w} h={h} f={f} r={r} />}
  </>
)
const Clip = ({ id, x, y, w, h, r, children }) => (
  <>
    <clipPath id={id}><R x={x} y={y} w={w} h={h} f="#000" r={r} /></clipPath>
    <g clipPath={`url(#${id})`}>{children}</g>
  </>
)
const Rule = ({ x, y, w, f = AS, h = 3 }) => <R x={x} y={y} w={w} h={h} f={f} r={h / 2} />
const View = ({ x, y, w, h, p, sun = 0.72 }) => (
  <>
    <R x={x} y={y} w={w} h={h} f={at(p, 0.9, 0.35)} />
    <Disc x={x + w * sun} y={y + h * 0.3} r={Math.round(h * 13) / 100} f="#F2B65A" />
    <Fill d={`M${x} ${y + h * 0.72}L${x + w * 0.3} ${y + h * 0.4}L${x + w * 0.58} ${y + h * 0.76}V${y + h}H${x}Z`} f={at(p, 0.62, 0.7)} />
    <Fill d={`M${x + w * 0.28} ${y + h}L${x + w * 0.68} ${y + h * 0.54}L${x + w} ${y + h * 0.82}V${y + h}Z`} f={at(p, 0.42, 0.8)} />
  </>
)
const TICK = 'M-3 .2l2 2.100 4-4.400'
const CROSS = 'M-2.500-2.500l5 5M2.500-2.500l-5 5'
const STAR = 'M0-5.800l1.700 3.600 4 .5-2.900 2.700.7 3.900L0 3l-3.500 1.900.7-3.900-2.900-2.700 4-.5z'

const PICTURES = {
  palette: ({ k, uid, small, dark }) => {
    let x = 14
    return (
      <>
        <R x={14} y={13.4} w={92} h={56} f="var(--ash)" r={6} />
        <Clip id={uid} x={14} y={12} w={92} h={56} r={6}>
          {[[k.pri, 46], [k.acc, 18], [at(k.pri, 0.72, 0.8), 12], [at(k.pri, 0.88, 0.45), 8], [k.dark, 8]].map(([c, w], i) => { x += w; return <R key={i} x={x - w} y={12} w={w + 0.5} h={56} f={c} /> })}
          {dark && <R x={14.5} y={12.5} w={91} h={55} f="none" r={5.5} stroke="#fff" strokeOpacity=".16" />}
          {!small && <T x={20} y={61} z={8} f="Geist Mono,monospace" w={500} c={on(k.pri)}>{k.pri}</T>}
        </Clip>
      </>
    )
  },
  semantic: ({ k, dark }) => [['#1F8A4C', TICK, 44], ['#B86E00', 'M0-3.200v3.600M0 3.200v.01', 34], ['#D2402F', CROSS, 50]].map(([c, g, w], i) => {
    const y = 12 + i * 20
    return (
      <g key={c}>
        <Sheet x={14} y={y} w={92} h={16} r={8} dark={dark} />
        <Disc x={23} y={y + 8} r={5.6} f={c} />
        <g transform={`translate(23 ${y + 8}) scale(.9)`}><P d={g} s="#fff" /></g>
        <Rule x={35} y={y + 6.5} w={w} />
        <R x={93} y={y + 4.5} w={7} h={7} f={[k.pri, at(k.pri, 0.72, 0.8), at(k.pri, 0.88, 0.45)][i]} r={2} />
      </g>
    )
  }),
  tint: ({ k, dark }) => {
    const s = ramp(k.pri, 7, 0.89, dark ? 0.4 : 0.3)
    const far = (c) => Math.abs(lch(c)[0] - lch(k.pri)[0])
    const me = s.reduce((b, c, i) => (far(c) < far(s[b]) ? i : b), 0)
    s[me] = k.pri
    return s.map((c, i) => {
      const x = 14 + i * 13.4
      const up = i === me ? 5 : 0
      return (
        <g key={i}>
          <R x={x} y={17 - up} w={11.6} h={46 + up * 2} f={c} r={4} />
          {up > 0 && <Disc x={x + 5.8} y={61} r={2} f={on(c)} />}
        </g>
      )
    })
  },
  gradient: ({ k, uid, dark }) => (
    <>
      <linearGradient id={uid} x1="0" y1="1" x2="1" y2="0"><stop offset=".1" stopColor={k.pri} /><stop offset=".9" stopColor={k.acc} /></linearGradient>
      <Sheet x={14} y={12} w={92} h={56} r={6} f={`url(#${uid})`} dark={dark} />
      <P d="M31 53L89 27" s="#fff" />
      {[[31, 53, k.pri], [89, 27, k.acc]].map(([x, y, c]) => <Disc key={x} x={x} y={y} r={6.5} f={c} stroke="#fff" strokeWidth="2.4" />)}
    </>
  ),
  // The mark comes from the real ratio, pass at 4.5 to 1. The figure is cut down, never rounded up.
  contrast: ({ k, small, dark }) => {
    const [L] = lch(k.pri)
    const faint = at(k.pri, L > 0.6 ? L - 0.13 : L + 0.13, 0.8)
    return [[14, on(k.pri)], [62, faint]].map(([x, c]) => {
      const r = ratio(k.pri, c)
      const ok = r >= 4.5
      const mark = (px) => <g transform={`translate(${px} 55)`}><P d={ok ? TICK : CROSS} s={ok ? '#1F8A4C' : '#D2402F'} w={2} /></g>
      return (
        <g key={x}>
          <Sheet x={x} y={12} w={44} h={56} r={6} f={k.pri} dark={dark} />
          <T x={x + 22} y={38} z={23} w={600} c={c} a="middle" ls={-0.02}>Aa</T>
          {small ? <><Disc x={x + 22} y={55} r={7.5} f="#fff" />{mark(x + 22)}</> : (
            <>
              <R x={x + 4} y={47.5} w={36} h={15} f="#fff" r={7.5} />
              {mark(x + 11)}
              <T x={x + 26} y={58.2} z={9} w={600} c="#141416" a="middle">{(Math.floor(r * 10) / 10).toFixed(1)}</T>
            </>
          )}
        </g>
      )
    })
  },
  icons: ({ k, dark }) => ['M-5.500 0L0-5l5.500 5M-3.800-1.200V5h7.600v-6.200', STAR, 'M0 5C-8.500 0-4.500-6.500 0-2.500 4.500-6.500 8.500 0 0 5z', 'M-4.800-1a4 4 0 1 0 8 0a4 4 0 1 0-8 0M2.200 2.200L5.200 5.200', 'M-5.500-4h11v8.500h-11zM-5.500-3.500L0 1l5.500-4.500', 'M-4 3.500V-.500a4 4 0 0 1 8 0v4M-5.500 3.500h11M-1 6h2'].map((d, i) => {
    const x = 14 + (i % 3) * 32
    const y = 12 + (i > 2 ? 29.5 : 0)
    const hot = i === 1
    return (
      <g key={i}>
        <Sheet x={x} y={y} w={28} h={26.5} r={6} f={hot ? k.pri : AP} dark={dark} />
        <g transform={`translate(${x + 14} ${y + 13.2})`}><P d={d} s={hot ? on(k.pri) : AI} /></g>
      </g>
    )
  }),
  emoji: () => {
    const y = '#F5C451'
    const k = '#4A2E0B'
    const eyes = (cy) => <><Disc x={88.5} y={cy} r={1.9} f={k} /><Disc x={97.5} y={cy} r={1.9} f={k} /></>
    return (
      <>
        <Disc x={42} y={40} r={28} f={y} />
        <P d="M29 35q4.500-6 9 0M46 35q4.500-6 9 0" s={k} w={2.8} />
        <P d="M29 45h26q-3 13-13 13t-13-13z" s={k} w={2.8} f={k} />
        <Disc x={93} y={25} r={13} f={y} />{eyes(22.5)}
        <P d="M87.500 29q5.500 4.500 11 0" s={k} w={2.4} />
        <Disc x={93} y={55} r={13} f={y} />{eyes(52)}
        <Disc x={93} y={60} r={3.2} f={k} />
      </>
    )
  },
  'font-gallery': ({ small, dark }) => [['serifAg', 16], ['wideAg', 11.5], ['monoAg', 14.5]].map(([id, z], i) => {
    const x = 14 + i * 32
    return (
      <g key={id}>
        <Sheet x={x} y={12} w={28} h={56} dark={dark} />
        <Shape id={id} x={x + 14} y={small ? 45.5 : 38.5} z={z} c={AI} a="middle" />
        {!small && <><Rule x={x + 6} y={50} w={16} /><Rule x={x + 9} y={57} w={10} /></>}
      </g>
    )
  }),
  'font-pair': ({ k, small, dark }) => (
    <>
      <Sheet x={14} y={12} w={92} h={56} dark={dark} />
      {small ? (
        <>
          <Shape id="serifAg" x={22} y={50} z={32} c={k.ink} />
          <Shape id="sansAg" x={70} y={50} z={22} c={AI} />
        </>
      ) : (
        <>
          <Shape id="serifHeading" x={22} y={38} z={17.5} c={k.ink} />
          <Shape id="sansBody" x={22} y={54.5} z={12.5} c={AI} />
        </>
      )}
    </>
  ),
  // Each letter is the last divided by 1.333.
  'type-scale': ({ k, dark }) => (
    <>
      <Sheet x={14} y={12} w={92} h={56} dark={dark} />
      <P d="M23 52.500H97" s={AS} w={1} />
      {[[23, 40], [48, 30], [67.5, 22.5], [83.5, 16.9]].map(([x, z], i) => <Shape key={x} id="a" x={x} y={52} z={z} c={i ? AI : k.ink} />)}
    </>
  ),
  'file-converter': ({ k, small }) => (
    <>
      {[[14, 'PNG', AS, AI], [69, 'WEBP', k.pri, on(k.pri)]].map(([x, label, c, f]) => {
        const d = `M${x + 0.5} 17.500q0-5 5-5h20l11 11v39q0 5-5 5h-26q-5 0-5-5z`
        return (
          <g key={label}>
            <g transform="translate(0 1.400)"><Fill d={d} f="var(--ash)" /></g>
            <P d={d} s={AL} w={1} f={AP} />
            <P d={`M${x + 25.5} 12.500v7q0 4 4 4h7`} s={AL} w={1} />
            <View x={x + 6} y={28} w={25} h={small ? 22 : 17} p={k.pri} />
            {small ? <R x={x + 6} y={54} w={25} h={7} f={c} r={3.5} /> : (
              <>
                <R x={x + 4} y={49} w={29} h={13} f={c} r={3} />
                <T x={x + 18.5} y={58.6} z={8.5} w={600} c={f} a="middle">{label}</T>
              </>
            )}
          </g>
        )
      })}
      <Disc x={60} y={41} r={8.5} f={AI} />
      <P d="M56 41h8M60.800 37.800l3.200 3.200-3.200 3.200" s={AP} />
    </>
  ),
  ratio: ({ k, uid }) => (
    <>
      <Clip id={uid} x={14} y={12} w={92} h={56} r={6}>
        <View x={14} y={12} w={92} h={56} p={k.pri} sun={0.6} />
        <P d="M14 12H106V68H14ZM32 19h56v42H32z" w={0} f="rgba(10,12,16,.5)" fillRule="evenodd" />
      </Clip>
      <P d="M32 28v-9h9M79 19h9v9M88 52v9h-9M41 61h-9v-9" s="#fff" w={2.6} />
    </>
  ),
  '3d-converter': ({ k }) => {
    const x = 39
    const y = 14
    const joints = [[81, 14], [103, 25], [103, 51], [81, 62], [59, 51], [59, 25], [81, 36]]
    return (
      <g transform="translate(-1 2)">
        <Fill d={`M${x} ${y}l22 11-22 11-22-11z`} f={at(k.pri, 0.8, 0.7)} />
        <Fill d={`M${x - 22} ${y + 11}l22 11v26l-22-11z`} f={at(k.pri, 0.62)} />
        <Fill d={`M${x + 22} ${y + 11}l-22 11v26l22-11z`} f={at(k.pri, 0.44)} />
        <P d="M81 14l22 11v26l-22 11-22-11V25zM59 25l22 11 22-11M81 36v26" s={AI} />
        {joints.map(([a, b]) => <Disc key={`${a} ${b}`} x={a} y={b} r={2.2} f={AP} stroke={AI} strokeWidth="1.6" />)}
      </g>
    )
  },
  'alt-text': ({ k, uid, small, dark }) => (
    <>
      <Sheet x={14} y={12} w={92} h={56} dark={dark} />
      <Clip id={uid} x={18} y={16} w={84} h={31} r={3}><View x={18} y={16} w={84} h={31} p={k.pri} /></Clip>
      {small ? <><Rule x={18} y={52} w={84} f={AI} h={4} /><Rule x={18} y={59.5} w={52} h={4} /></> : (
        <>
          <R x={18} y={51} w={22} h={12.5} f={AI} r={3} />
          <T x={29} y={60.6} z={8.5} w={600} c={AP} a="middle">ALT</T>
          <Rule x={45} y={52.5} w={57} /><Rule x={45} y={59} w={36} />
        </>
      )}
    </>
  ),
  // All tools: four sheets, the quietest tile in the grid.
  all: ({ uid, dark }) => (
    <>
      {[[35, 15], [62, 15], [35, 42], [62, 42]].map(([x, y], i) => <Sheet key={i} x={x} y={y} w={23} h={23} r={5} dark={dark} f={['#0F5C5B', AP, AP, `url(#${uid})`][i]} />)}
      <linearGradient id={uid} x1="0" y1="1" x2="1" y2="0"><stop offset=".1" stopColor="#0F5C5B" /><stop offset=".9" stopColor="#F2A65A" /></linearGradient>
      <T x={73.5} y={31} z={12} w={600} c={AI} a="middle">Aa</T>
      <g transform="translate(46.5 54) scale(1.15)"><P d={STAR} s={AI} w={1.6} /></g>
    </>
  ),
}

/** The colours a picture is drawn in: its own set, or grown from a held colour. */
function kit(held, dark) {
  const colour = toHex(held)
  const [pri, , acc, deep] = colour ? grow(colour) : ['#0F5C5B', '', '#F2A65A', dark ? '#3A4A47' : '#14211F']
  const L = lch(pri)[0]
  return { pri, acc, dark: deep, ink: at(pri, dark ? Math.max(L, 0.76) : Math.min(L, 0.5), 0.9) }
}

/**
 * The picture for a tool id from tools.js, or "all". `colour` is a held hex: pass it only for a
 * tool that opens with it. `dark` follows the page theme unless given.
 */
export default function ToolPicture({ id, colour = null, small = false, dark, className = '' }) {
  const themeDark = useSyncExternalStore(watchTheme, isDark, () => false)
  const uid = `tp${useId().replace(/[^a-z0-9]/gi, '')}`
  const night = dark ?? themeDark
  const draw = PICTURES[id]
  if (!draw) return null
  return (
    <svg className={`tool-picture ${className}`.trim()} viewBox="0 2 120 76" aria-hidden="true" focusable="false">
      {draw({ k: kit(colour, night), uid, small, dark: night })}
    </svg>
  )
}
