// Text, as a page: "Saltbush Review", a made-up quarterly. Literata display, Instrument Sans body.
// One article with a headline, standfirst, two paragraphs, a captioned figure and a footnote, so every
// size step has a real job on a real page. Dialog only; the inline stage keeps its own TextScene.
import { Page, Photo } from './sceneKit.jsx'
import { plainPart } from './sceneParts.js'
import { TEXT_JOBS } from '../dialogChecks.js'

// Stand-in photo until a final one lands: swap this one constant.
const PHOTO = { src: '/samples/from-image/coast.webp', thumb: '/samples/from-image/coast-thumb.webp' }

const [LARGE, BODY, BOLD] = TEXT_JOBS

export default function TextPageScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (roles, ...jobs) => plainPart(roles, jobs, ratio, check)
  return (
    <Page scene="text" name="Text" what="an article in Saltbush Review" accent="oklch(0.5 0.1 200)" {...{ fg, bg, ratio, theme, check, narrow, chrome }}>
      <header className="pg-top">
        <div className="pg-wm" data-group="brand" {...p('bold', BOLD)}>
          <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path d="M1 15c3-6 6-9 10-9s7 3 10 9M5 15c2-3 4-4.500 6-4.500s4 1.500 6 4.500M11 6V1" fill="none" stroke="var(--accent)" strokeWidth="1.800" strokeLinecap="round" /></svg>Saltbush Review
        </div>
        {narrow ? (
          <span className="pg-menu" data-group="nav" {...p('body', BODY)}>Menu</span>
        ) : (
          <nav className="pg-nav" data-group="nav" {...p('body', BODY)}><span className="is-cur">Essays</span><span>Archive</span><span>Issue 14</span><span>Subscribe</span></nav>
        )}
      </header>

      <div className="tx-main">
        <article className="tx-col" data-role="pair">
          <div className="tx-head" data-group="headline">
            <p className="tx-kicker" {...p('body', BODY)}>Essay · Issue 14, Summer</p>
            <h1 {...p('large', LARGE)}>The quiet work of keeping a harbour light</h1>
            <p className="tx-stand" {...p('body', BODY)}>For 112 years someone has climbed the stairs at Cape Hollis each dusk. Now the job belongs to a timer and two volunteers.</p>
          </div>
          <div className="tx-body" data-group="text">
            <p {...p('body', BODY)}>The lamp was lit by hand until 1964, when a clockwork switch took over the first half of the night. Marion Teague, the last paid keeper, stayed on for another nine years to wind it, oil the gears and write each evening in a logbook she called the short story.</p>
            <h2 {...p('bold', BOLD)}>Who keeps the light now</h2>
            <p {...p('body', BODY)}>Today two members of the local sea rescue group walk up on Sundays to wipe the lens and check the timer against the tide tables. It takes forty minutes, and in a good week it is the only visit the tower gets.</p>
          </div>
          <figure className="tx-fig" data-group="figure">
            <Photo photo={PHOTO} sizes={narrow ? "350px" : "720px"} alt="A rocky headland at dusk, with the Cape Hollis light on its tip." />
            <figcaption {...p('body', BODY)}>Cape Hollis from the north track, an hour before the light comes on.</figcaption>
          </figure>
          <p className="tx-note" data-group="footnote" {...p('body', BODY)}>Logbook entries are quoted with the permission of the Cape Hollis Historical Society, which holds volumes from 1912 to 2024.</p>
        </article>
        {!narrow && (
          <aside className="tx-toc" data-group="toc">
            <p className="tx-toc-h" {...p('body', BODY)}>On this page</p>
            <ol>
              <li className="is-cur" {...p('body', BODY)}>A hand-lit lamp</li>
              <li {...p('body', BODY)}>Who keeps the light now</li>
              <li {...p('body', BODY)}>The lamp room</li>
              <li {...p('body', BODY)}>Notes</li>
            </ol>
          </aside>
        )}
      </div>
    </Page>
  )
}
