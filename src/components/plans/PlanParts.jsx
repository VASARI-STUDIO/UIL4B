// Small pieces of the /plans page that more than one section prints.

import { freeEditionKitNames } from '../../config/exportThemePicker'
import { THEME_FACTS } from '../../config/planFacts'

// The go arrow inside an ink pill. The stylesheet turns it on hover and focus.
export function GoArrow() {
  return (
    <span className="mi-go hpl-go-icon" aria-hidden="true">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M7 17L17 7M8 7h9v9" />
      </svg>
    </span>
  )
}

// UI L4B's own kit, drawn by the export kits: Toolbook in the Free panel, since Free gives it in full,
// and two of the kits Pro adds in the Pro panel. Daybook is named in the caption (no UI L4B page of it is made).
const FREE_SHOT = {
  id: 'toolbook',
  src: '/home-exports/uil4b-book-screen-1000.webp',
  srcSet: '/home-exports/uil4b-book-screen-500.webp 500w, /home-exports/uil4b-book-screen-1000.webp 1000w',
  sizes: '(max-width: 767px) calc(100vw - 80px), (max-width: 1199px) 606px, 320px',
  width: 1000,
  height: 625,
  alt: 'The first screen of UI L4B in the Toolbook kit',
}
const PRO_SHOTS = [
  { id: 'foundry', page: 'p01', alt: 'The cover of UI L4B in the Foundry kit' },
  { id: 'fieldwork', page: 'p24', alt: 'UI L4B on a billboard and a sign, in the Fieldwork kit' },
].map(({ id, page, alt }) => ({
  id,
  src: `/home-exports/v2/uil4b-${id}/${page}-m.webp`,
  srcSet: `/home-exports/v2/uil4b-${id}/${page}-m.webp 480w, /home-exports/v2/uil4b-${id}/${page}-l.webp 1920w`,
  sizes: '(max-width: 767px) calc(50vw - 46px), 340px',
  width: 1920,
  height: 1080,
  alt,
}))

function KitShot({ shot }) {
  const { id, alt, ...img } = shot
  return <img className={`pa-cover pa-cover--${id}`} alt={alt} loading="lazy" decoding="async" {...img} />
}

/** The free kit, in the Free panel. */
export function FreeFigure() {
  return (
    <figure className="pa-freefig">
      <KitShot shot={FREE_SHOT} />
    </figure>
  )
}

/** Two of the kits Pro adds, in the Pro panel. */
export function PlanFigure() {
  return (
    <figure className="pa-fig">
      <div className="pa-covers">
        {PRO_SHOTS.map((shot) => <KitShot key={shot.id} shot={shot} />)}
      </div>
      <figcaption className="pa-cap">
        UI L4B's own kit. {freeEditionKitNames()} is free; Pro adds {THEME_FACTS.proNames}.
      </figcaption>
    </figure>
  )
}
