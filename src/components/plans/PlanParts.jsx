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

// Three of the four Pro export kits, drawn with UI L4B's own kit: the first page of each. Toolbook uses
// the book screen in public/home-exports; Foundry and Fieldwork use page 1 of their kit in
// public/home-exports/v2. Daybook is named in the caption (no UI L4B page of it is made).
const KIT_SHOTS = [
  { id: 'toolbook', src: '/home-exports/uil4b-book-screen-500.webp', alt: 'The first page of UI L4B in the Toolbook kit' },
  { id: 'foundry', src: '/home-exports/v2/uil4b-foundry/p01-m.webp', alt: 'The first page of UI L4B in the Foundry kit' },
  { id: 'fieldwork', src: '/home-exports/v2/uil4b-fieldwork/p01-m.webp', alt: 'The first page of UI L4B in the Fieldwork kit' },
]

export function PlanFigure() {
  return (
    <figure className="pa-fig">
      <div className="pa-covers">
        {KIT_SHOTS.map((shot) => (
          <img
            key={shot.id}
            className={`pa-cover pa-cover--${shot.id}`}
            src={shot.src}
            alt={shot.alt}
            width={480}
            height={270}
            loading="lazy"
            decoding="async"
          />
        ))}
      </div>
      <figcaption className="pa-cap">
        UI L4B's own kit. {freeEditionKitNames()} is free; Pro adds {THEME_FACTS.proNames}.
      </figcaption>
    </figure>
  )
}
