// The can 09 plate: a photograph of three cans whose white label bands are filled from the user's
// palette. The photo is the base; each band is an SVG rect painted through a luminance mask of that
// band, then the shade layer (multiply) puts the cylinder's light back and the spec layer (screen)
// puts the highlights back. Dark theme draws the cans from the group-alpha layer onto the raised
// ground, since multiplying the photo onto a dark panel would turn it black.
//
// The image set is made by scripts/previews/build-can-09.mjs, which also writes can09-map.json
// beside this file. Until that file exists there is nothing to draw, so the plate is a neutral box
// at the exact slot size (explicit width and height, so nothing moves when the photo arrives).
import { useId } from 'react'
import { hexToOklch } from '../../../utils/colors.js'
import { CAN_PLATE_ALT, CROPS, plateSizes } from './canPlateData.js'
import '../../../styles/scenes/can-plate.css'

const BASE = '/previews/kettlebird'
const SOURCE_W = 2048
const SOURCE_H = 1152

// Resolves to {} until the script has written can09-map.json (no import error, no manual switch).
const found = import.meta.glob('./can09-map.json', { eager: true, import: 'default' })
const MAP = found['./can09-map.json'] || null


const darkFill = (hex) => hexToOklch(hex)[0] / 100 < 0.30

/**
 * @param {object} props
 * @param {'wide'|'phone'} [props.crop]
 * @param {{cans: {key: string, fill: string, ink: string}[]}} [props.roles] from canRoles(); each can's
 *   fill and mark ink. Without it the bands keep their CSS variables (--pv-can-n, --pv-can-n-ink).
 * @param {'light'|'dark'} [props.theme]
 * @param {number} [props.renderedWidth] the plate's on-screen width in px, for `sizes`
 * @param {boolean} [props.eager] the default scene: eager load and high fetch priority
 */
export default function CanPlate({ crop = 'wide', roles, theme = 'light', renderedWidth, eager = false }) {
  const uid = useId().replace(/:/g, '')
  const slot = CROPS[crop] || CROPS.wide
  const frame = { width: slot.width, height: slot.height, aspectRatio: `${slot.width} / ${slot.height}` }

  if (!MAP) {
    return <figure className="pv-can" data-ready="false" data-crop={crop} data-theme={theme} style={frame} role="img" aria-label={CAN_PLATE_ALT} />
  }

  const phone = crop === 'phone'
  // The phone crop is the 1344 x 1152 block from x 352 of the source; the SVG uses the same box.
  const view = phone ? `352 0 1344 1152` : `0 0 ${SOURCE_W} ${SOURCE_H}`
  const srcSet = slot.files.map(([w, f]) => `${BASE}/${f} ${w}w`).join(', ')
  const fills = Object.fromEntries((roles?.cans || []).map((c) => [c.key, c]))
  const order = MAP.cans // back to front, each { key, band, mark }
  const dark = theme === 'dark'
  const veryDark = (roles?.cans || []).some((c) => darkFill(c.fill))

  return (
    <figure className="pv-can" data-ready="true" data-crop={crop} data-theme={theme} style={frame}>
      {dark ? null : (
        <img
          src={`${BASE}/${slot.files[slot.files.length - 1][1]}`}
          srcSet={srcSet}
          sizes={plateSizes(slot.width, renderedWidth ? renderedWidth / slot.width : 1)}
          width={slot.width}
          height={slot.height}
          alt={CAN_PLATE_ALT}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
        />
      )}
      <svg viewBox={view} preserveAspectRatio="xMidYMid slice" role={dark ? 'img' : undefined} aria-label={dark ? CAN_PLATE_ALT : undefined} aria-hidden={dark ? undefined : true} focusable="false">
        <defs>
          {order.map((c) => (
            <mask key={c.key} id={`${uid}-${c.key}`} maskUnits="userSpaceOnUse" x="0" y="0" width={SOURCE_W} height={SOURCE_H}>
              <image href={`${BASE}/09-band-${c.band.name}.webp`} x="0" y="0" width={SOURCE_W} height={SOURCE_H} />
            </mask>
          ))}
        </defs>
        {dark && <image href={`${BASE}/09-group-alpha.webp`} x="0" y="0" width={SOURCE_W} height={SOURCE_H} />}
        {order.map((c) => {
          const f = fills[c.key]
          const { x, y, w, h } = c.mark
          const cx = x + w / 2
          const cy = y + h / 2
          return (
            <g key={c.key} mask={`url(#${uid}-${c.key})`}>
              <rect data-band={c.key} x="0" y="0" width={SOURCE_W} height={SOURCE_H} fill={f?.fill || `var(--pv-${c.key})`} />
              <g transform={`rotate(-90 ${cx} ${cy})`} data-mark={c.key} fill={f?.ink || `var(--pv-${c.key}-ink)`} fontFamily="var(--pv-head)" fontWeight="700" textAnchor="middle">
                <text x={cx} y={cy - w * 0.06} fontSize={w * 0.30} textLength={h * 0.9} lengthAdjust="spacingAndGlyphs">KETTLEBIRD</text>
                <text x={cx} y={cy + w * 0.30} fontSize={w * 0.22} textLength={h * 0.9} lengthAdjust="spacingAndGlyphs">{c.flavour}</text>
              </g>
            </g>
          )
        })}
        {/* The script bakes the union of the bands into both layers: white for multiply, black for screen, elsewhere. */}
        <g>
          <image href={`${BASE}/09-shade.webp`} x="0" y="0" width={SOURCE_W} height={SOURCE_H} style={{ mixBlendMode: 'multiply' }} opacity={dark ? 0.5 : veryDark ? 0.6 : 1} />
          <image href={`${BASE}/09-spec.webp`} x="0" y="0" width={SOURCE_W} height={SOURCE_H} style={{ mixBlendMode: 'screen' }} />
        </g>
      </svg>
    </figure>
  )
}
