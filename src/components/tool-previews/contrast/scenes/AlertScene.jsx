// Alert and toast: Understorey, shade-plant boxes. Young Serif display, Schibsted Grotesk UI. An
// account page with an inline alert and a delivery summary, a portrait photo opposite, and a toast
// (the pair swapped, which keeps the same ratio) held to the bottom of the visible stage, as a real toast sits.
import { useLayoutEffect, useRef } from 'react'
import { Page, Photo } from './sceneKit.jsx'
import { part } from './sceneParts.js'

// Stand-in photo until the real one lands: swap this one constant.
const PHOTO = { src: '/samples/from-image/leaf.webp', thumb: '/samples/from-image/leaf-thumb.webp' }

// The toast rides the bottom of the visible stage: 32 screen pixels up, or 112 while "More below" and
// its fade are there. The scene is scaled to fit and a sticky offset is in unscaled pixels, so each
// offset is worked out from where the toast should show. It waits at the foot of the page instead on a
// phone stage too short to hold it under the alert's button, and on a scaled one, where a sticky offset
// drifts as the page scrolls.
function useToastLane() {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const lane = ref.current
    const page = lane?.parentElement
    if (!page) return undefined
    const place = () => {
      const scale = page.offsetWidth ? page.getBoundingClientRect().width / page.offsetWidth : 1
      const index = lane.closest('.ctd')?.dataset.layout === 'index'
      const clear = 112
      const stage = lane.closest('.tp-stage')
      const act = page.querySelector('.al-act')
      if (!stage) return
      // How much of the unscaled page the stage shows before any scroll.
      const shown = stage.clientHeight - (page.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop)
      const offset = (up) => `${Math.round(shown - (shown - up) / (scale || 1))}px`
      lane.style.setProperty('--al-rest', offset(32))
      lane.style.setProperty('--al-opening', offset(clear))
      if (!act) return
      const actFoot = (act.getBoundingClientRect().bottom - page.getBoundingClientRect().top) + 8
      const toastTop = stage.clientHeight - clear - lane.firstElementChild.getBoundingClientRect().height
      lane.toggleAttribute('data-foot', !index && (scale < 0.99 || toastTop < actFoot))
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(page)
    const stage = lane.closest('.tp-stage')
    if (stage) ro.observe(stage)
    return () => ro.disconnect()
  }, [])
  return ref
}

export default function AlertScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (r) => part(r, ratio, check)
  const laneRef = useToastLane()
  return (
    <Page scene="alert" name="Alert and toast" what="an Understorey account page" accent="oklch(0.52 0.11 150)" {...{ fg, bg, ratio, theme, check, narrow, chrome }}>
      <header className="pg-top">
        <div className="pg-wm" data-group="brand" {...p('large')}>
          <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M9 19V8M9 8C9 4 6 1.5 1.5 1.5 1.5 6 4.5 8 9 8Zm0 3c0-3.5 3-6 7.5-6 0 4.5-3 6-7.5 6Z" fill="var(--accent)" stroke="var(--accent)" strokeWidth="1.4" /></svg>Understorey
        </div>
        {narrow ? (
          <span className="pg-menu" data-group="nav" {...p('body')}>Menu</span>
        ) : (
          <nav className="pg-nav" data-group="nav" {...p('body')}><span>Plants</span><span>Gifts</span><span className="is-cur">Your boxes</span><span>Mia Okafor</span></nav>
        )}
      </header>

      <div className="al-main">
        <section className="al-acct">
          <h1 data-group="headline" {...p('large')}>Your January box is being potted</h1>
          <p className="al-sub" data-group="intro" {...p('body')}>Four shade plants for a south-facing balcony, with a care card for each.</p>
          <div className="al-alert" data-group="alert">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" {...p('alert-icon')}><path d="M10 2 19 18H1L10 2Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M10 8v4.5M10 15v.1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>
            <p {...p('alert-text')}><b>Card ending 4417 expires this month</b>Update it by 28 December so your January box can ship.</p>
            <span className="al-act" {...p('button-label')}>Update card</span>
          </div>
          <dl className="al-sum" data-group="summary">
            <div><dt {...p('label')}>Delivery</dt><dd {...p('figures')}>Fri 8 Jan, 8 am to 1 pm</dd></div>
            <div><dt {...p('label')}>Box</dt><dd {...p('body')}>Shade, small</dd></div>
            <div><dt {...p('label')}>Price</dt><dd {...p('figures')}>$64.00</dd></div>
            <div><dt {...p('label')}>Delivery fee</dt><dd {...p('figures')}>$9.50</dd></div>
            <div className="is-tot"><dt {...p('label')}>Total</dt><dd {...p('figures')}>$73.50</dd></div>
          </dl>
        </section>
        <aside className="al-visual">
          <figure className="al-photo"><Photo photo={PHOTO} sizes={narrow ? '350px' : '380px'} /></figure>
          <p className="al-cap" {...p('help')}>Care tip: mist the leaves once a week.</p>
        </aside>
      </div>

      <div className="al-lane" ref={laneRef}>
        <div className="al-toast" data-group="toast">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" {...p('alert-icon')}><path d="m3.5 9.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span {...p('alert-text')}>Delivery moved to 8 January</span>
          <u {...p('button-label')}>Undo</u>
        </div>
      </div>
    </Page>
  )
}
