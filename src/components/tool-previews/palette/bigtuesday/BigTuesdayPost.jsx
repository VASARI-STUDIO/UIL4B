// The Social post scene: a pizza shop opening, told in four 1080 by 1350 slides, painted with the user's palette and shown
// where a post is seen, on a photo app's own page. The slides swipe and the arrows step them; the heart, the comments,
// Save and Follow work, and the shop's earlier posts open in its place. On a computer the comments sit beside the picture.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useEscapeLayer } from '../../../palette/escapeLayer'
import PreviewImage from '../../../palette/PreviewImage.jsx'
import { PREVIEW_ASSETS } from '../../../../data/previewAssets.js'
import { useSheetFonts } from '../lowtide/sheetEdge.js'
import { bigTuesdayPaint, bigTuesdayVars } from './bigTuesdayVars.js'
import { SLICES, TOPPINGS } from './pie.js'
import { MENU, POSTS } from './slides.js'
import './bigtuesday.css'

const FONT_FILES = ['/fonts/young-serif/young-serif-400.woff2', '/fonts/instrument-sans-latin.woff2']
const FONTS = ['400 16px "BT Young Serif"', '400 16px "Instrument Sans"']
const SIZES = '(max-width: 767px) 470px, 464px'
const HEART = 'M12 20.5C6.2 16.4 3 13 3 9.2 3 6.6 5 4.7 7.4 4.7c1.9 0 3.6 1.1 4.6 2.9 1-1.8 2.7-2.9 4.6-2.9C19 4.7 21 6.6 21 9.2c0 3.8-3.2 7.2-9 11.3z'
const TALK = 'M20.5 12a8.5 8.500 0 1 0-3.600 6.940L20.500 20l-1.100-3.700A8.460 8.460 0 0 0 20.500 12z'
const SHARE = 'M21 3.500L10.500 14M21 3.500L14.500 21l-4-7-7-4z'
const MORE = 'M5 12h.01M12 12h.01M19 12h.01'
const SAVE = 'M6 4h12v16.500l-6-5.200-6 5.200z'
// Three regulars' pictures, each a corner of the table photograph: how far it is zoomed and where it sits.
const FACES = { glasses: ['90px', '-52px', '-4px'], pizza: ['105px', '-16px', '-63px'], bottle: ['100px', '-5px', '-9px'] }

// A phone held sideways has about 215 px for the scene, so a post of several pictures lays them all out in one row.
const SIDEWAYS = '(orientation: landscape) and (max-height: 480px)'
const watchSideways = (tell) => { const m = window.matchMedia(SIDEWAYS); m.addEventListener('change', tell); return () => m.removeEventListener('change', tell) }
const isSideways = () => window.matchMedia(SIDEWAYS).matches

const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} /></svg>
const still = () => document.documentElement.dataset.reducedMotion === 'true' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Pie({ toppings = false }) {
  return (
    <svg className="bt-pie" viewBox="-200 -215 400 400" aria-hidden="true" focusable="false">
      {SLICES.map((s, i) => (
        <g key={i} className={s.big ? 'bt-tue' : undefined} style={{ '--rest': `${s.rest[0]}px,${s.rest[1]}px`, '--out': `${s.out[0]}px,${s.out[1]}px` }}>
          <path d={s.d} strokeWidth="9" strokeLinejoin="round" />
          {s.big && toppings && TOPPINGS.map((t) => <circle key={t.cx} {...t} />)}
        </g>
      ))}
    </svg>
  )
}

function ShopFace({ small }) {
  return <span className={small ? 'bt-ring is-small' : 'bt-ring'} data-role={small ? undefined : 'accent'}><span className="bt-face" data-role={small ? undefined : 'primary'}><Pie /></span></span>
}

/** One picture. A colour is only "used here" while its slide is on show (`seen`), so Show roles never rings one out of sight. */
function Slide({ id, seen = true, paint, label, tile = false }) {
  const role = (name) => (seen ? name : undefined)
  const box = { 'aria-label': label, role: label ? 'group' : undefined, inert: !seen }
  const sizes = tile ? '(max-width: 767px) 160px, 330px' : SIZES
  const photo = (asset, alt, eager) => <PreviewImage asset={PREVIEW_ASSETS[asset]} alt={tile ? '' : alt} sizes={sizes} eager={eager} />
  if (id === 'name') return (
    <div {...box} className="bt-slide bt-oven">
      {photo('pizza-oven', 'A pizza with blistered crust coming out of a wood-fired oven', !tile)}
      <p className="bt-name" data-role={role(paint.photoRole)}>Big<br />Tuesday</p>
      <p className="bt-line"><b>Now open</b>Wood-fired pizza from 5 pm, nightly.<br />{' '}Sydney Road, Brunswick.</p>
    </div>
  )
  if (id === 'idea') return (
    <div {...box} className="bt-slide bt-idea" data-role={role('primary')} data-on={seen || undefined}>
      <Pie toppings />
      {seen && <i className="bt-spot" data-role={paint.sliceRole} />}
      <h2>Seven nights.<br />One big Tuesday.</h2>
    </div>
  )
  if (id === 'menu') return (
    <div {...box} className="bt-slide bt-menu" data-role={role('secondary')}>
      <h2>From the oven</h2>
      <ul>{MENU.map(([name, price, what]) => <li key={name}><b>{name}</b><b>{price}</b><span>{what}</span></li>)}</ul>
    </div>
  )
  if (id === 'deal') return (
    <div {...box} className="bt-slide bt-deal">
      {photo('pizza-table', 'Two pizzas, a bottle of red and two glasses on a wooden table')}
      <p data-role={role('accent')}><b>Two pizzas and<br />{' '}a bottle, $55</b><span>Every Tuesday from 5 pm</span></p>
    </div>
  )
  if (id === 'soon') return (
    <div {...box} className="bt-slide bt-soon" data-role={role('accent')}>
      <p>Sydney Road,<br />{' '}Brunswick</p>
      <h2>Opens<br />{' '}Tuesday</h2>
    </div>
  )
  if (id === 'slice') return (
    <div {...box} className="bt-slide bt-slice" data-role={role('secondary')}>
      <svg viewBox="0 0 1080 1350" aria-hidden="true" focusable="false"><g transform="translate(-90 1010) rotate(-12) scale(6.6)"><path d={SLICES[1].d} />{TOPPINGS.map((t) => <circle key={t.cx} {...t} />)}</g></svg>
    </div>
  )
  return <div {...box} className="bt-slide bt-fire">{photo('pizza-oven', 'A pizza in front of the flames of a wood-fired oven')}</div>
}

function Comment({ who, face, time, text, reply, you, liked, onLike, onReply }) {
  const [zoom, x, y] = FACES[face] || []
  return (
    <li className={reply ? 'is-reply' : undefined}>
      {you ? <span className="bt-you"><Icon d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4 0-7.500 2-7.500 5v1h15v-1c0-3-3.500-5-7.500-5z" /></span>
        : face ? <span className="bt-face-photo" style={{ '--zoom': zoom, '--x': x, '--y': y }}><PreviewImage asset={PREVIEW_ASSETS['pizza-table']} alt="" sizes="105px" /></span>
          : <ShopFace small />}
      <p><b>{who}</b>{' '}{text}</p>
      <small>{time}{onReply && <button type="button" aria-label={`Reply to ${who}`} onClick={onReply}>Reply</button>}</small>
      {onLike && <button type="button" className="bt-heart" aria-label={`Heart ${who}’s comment`} aria-pressed={Boolean(liked)} onClick={onLike}><Icon d={HEART} /></button>}
    </li>
  )
}

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme] the app theme: the page round the slides follows it, the slides do not
 * @param {boolean} [props.phone] one column, as the app has it
 */
export default function BigTuesdayPost({ roles, extras = [], theme = 'light', phone = false }) {
  const ref = useRef(null)
  const track = useRef(null)
  const field = useRef(null)
  const [id, setId] = useState('open')
  const [at, setAt] = useState(0)
  const [mine, setMine] = useState({}) // per post: liked, saved, and what was said
  const [following, setFollowing] = useState(false)
  const [draft, setDraft] = useState('')
  const [menu, setMenu] = useState(false)
  const [note, setNote] = useState('')
  const dots = useRef(null)
  useSheetFonts(ref, FONT_FILES, FONTS)
  const post = POSTS.find((p) => p.id === id)
  const my = mine[id] || {}
  const change = (next) => setMine((m) => ({ ...m, [id]: { ...m[id], ...next } }))
  const last = post.slides.length - 1
  const paint = bigTuesdayPaint(roles)
  const row = useSyncExternalStore(watchSideways, isSideways, () => false) && phone && last > 0
  const steps = last > 0 && !row
  // Where the strip is heading. Quick presses step from here, not from the slide still going past; it settles once the strip rests.
  const goal = useRef(0)
  const rest = useRef(0)
  const sync = useCallback(() => {
    const el = track.current
    const now = Math.max(0, Math.min(last, Math.round(el.scrollLeft / el.clientWidth)))
    setAt(now)
    clearTimeout(rest.current)
    rest.current = setTimeout(() => { goal.current = now }, 160)
  }, [last])
  useEffect(() => { track.current.scrollLeft = 0; goal.current = 0; setAt(0); return () => clearTimeout(rest.current) }, [phone, id, row])
  const go = (slide) => {
    clearTimeout(rest.current)
    goal.current = Math.max(0, Math.min(last, slide))
    track.current.scrollTo({ left: goal.current * track.current.clientWidth, behavior: still() ? 'auto' : 'smooth' })
  }
  const keys = (e) => {
    const to = { Home: 0, End: last, ArrowLeft: goal.current - 1, ArrowRight: goal.current + 1 }[e.key]
    if (to === undefined || !steps) return
    e.preventDefault()
    go(to)
  }
  const openPost = (next) => {
    setId(next)
    setDraft('')
    setMenu(false)
    track.current.focus({ preventScroll: true })
    ref.current.closest('.tp-stage')?.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' })
  }
  const say = (e) => {
    e.preventDefault()
    if (!draft.trim()) return
    change({ said: [...(my.said || []), draft.trim()] })
    setDraft('')
  }
  const back = useCallback(() => openPost('open'), [])
  useEscapeLayer(id !== 'open', back) // Escape steps back to the latest post first, then closes the preview.
  const said = my.said || []
  const hearts = my.hearts || []
  const heart = (key) => change({ hearts: hearts.includes(key) ? hearts.filter((k) => k !== key) : [...hearts, key] })
  const reply = (who) => { setDraft(`@${who} `); field.current.focus() }
  // The post is a sample with no address of its own, so sharing copies its words.
  const share = async () => {
    setMenu(false)
    try { await navigator.clipboard.writeText(`bigtuesdaypizza: ${post.caption}`); setNote('Caption copied') } catch { setNote('Copying is turned off here') }
  }
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 2200); return () => clearTimeout(t) }, [note])
  const menuOff = useCallback(() => { setMenu(false); dots.current.focus() }, [])
  useEscapeLayer(menu, menuOff)
  // On a computer the newest comment can sit below the list's fold.
  const list = useRef(null)
  useEffect(() => { if (said.length && list.current) list.current.scrollTop = list.current.scrollHeight }, [said.length])
  return (
    <div ref={ref} className="pps bt" data-wide={!phone || undefined} data-row={row || undefined} data-theme={theme} style={bigTuesdayVars(roles, extras, theme)}>
      <div className="bt-in">
        <article className="bt-post" aria-label={`Post by bigtuesdaypizza: ${post.label}`}>
          <div className="bt-head">
            {id !== 'open' && <button type="button" className="bt-act bt-back" aria-label="Back to the latest post" onClick={back}><Icon d="M15 5l-7 7 7 7" /></button>}
            <ShopFace />
            <p className="bt-who"><b>bigtuesdaypizza</b><span>Brunswick, Melbourne</span></p>
            <button type="button" className="bt-follow" aria-pressed={following} aria-label="Follow bigtuesdaypizza" onClick={() => setFollowing(!following)}>{following ? 'Following' : 'Follow'}</button>
            <div className="bt-menu-box" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false) }}>
              <button ref={dots} type="button" className="bt-act bt-dots3" aria-label="More options" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon d={MORE} /></button>
              {menu && (
                <ul className="bt-pop">
                  <li><button type="button" onClick={() => { setFollowing(!following); menuOff() }}>{following ? 'Unfollow' : 'Follow'}</button></li>
                  <li><button type="button" onClick={() => { change({ saved: !my.saved }); menuOff() }}>{my.saved ? 'Remove from saved' : 'Save post'}</button></li>
                  <li><button type="button" onClick={() => { share(); dots.current.focus() }}>Copy caption</button></li>
                </ul>
              )}
            </div>
          </div>
          <div className="bt-pic">
            <div ref={track} className="bt-track" onScroll={sync} onKeyDown={keys} role="group" aria-label={last ? 'Pictures' : 'Picture'} tabIndex={row ? -1 : 0}>
              {post.slides.map((s, i) => <Slide key={s} id={s} seen={row || i === at} paint={paint} label={last ? `Picture ${i + 1}` : undefined} />)}
            </div>
            <span className="bt-note" role="status">{note}</span>
            {steps && (
              <>
                <span className="bt-count" aria-live="polite">{at + 1}/{last + 1}</span>
                <button type="button" className="bt-arrow bt-prev" aria-label="Previous picture" aria-disabled={at === 0} onClick={() => go(goal.current - 1)}><Icon d="M15 5l-7 7 7 7" /></button>
                <button type="button" className="bt-arrow bt-next" aria-label="Next picture" aria-disabled={at === last} onClick={() => go(goal.current + 1)}><Icon d="M9 5l7 7-7 7" /></button>
              </>
            )}
          </div>
          <div className="bt-acts bt-panel">
            <div>
              <button type="button" className="bt-act bt-like" aria-label={`Like, ${post.likes + (my.liked ? 1 : 0)}`} aria-pressed={Boolean(my.liked)} onClick={() => change({ liked: !my.liked })}><Icon d={HEART} />{post.likes + (my.liked ? 1 : 0)}</button>
              <button type="button" className="bt-act" aria-label={`Add a comment, ${post.comments.length + said.length} so far`} onClick={() => field.current.focus()}><Icon d={TALK} />{post.comments.length + said.length}</button>
              <button type="button" className="bt-act" aria-label="Share" onClick={share}><Icon d={SHARE} /></button>
            </div>
            <span className="bt-dots" aria-hidden="true">{steps && post.slides.map((s, i) => <i key={s} data-on={i === at || undefined} />)}</span>
            <div><button type="button" className="bt-act bt-save" aria-label="Save" aria-pressed={Boolean(my.saved)} onClick={() => change({ saved: !my.saved })}><Icon d={SAVE} /></button></div>
          </div>
          <ul ref={list} className="bt-talk bt-panel" aria-label="Caption and comments">
            <Comment who="bigtuesdaypizza" time={post.time} text={post.caption} />
            {post.comments.map((c) => <Comment key={c.text} {...c} liked={hearts.includes(c.text)} onLike={() => heart(c.text)} onReply={() => reply(c.who)} />)}
            {said.map((text, i) => <Comment key={i} you who="you" time="now" text={text} />)}
          </ul>
          <form className="bt-add" onSubmit={say}>
            <input ref={field} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200} placeholder="Add a comment" aria-label="Add a comment" autoComplete="off" enterKeyHint="send" />
            <button type="submit" aria-disabled={!draft.trim()}>Post</button>
          </form>
        </article>
        <section className="bt-more" aria-label="More from bigtuesdaypizza">
          <h2>More from <b>bigtuesdaypizza</b></h2>
          <ul>{POSTS.filter((p) => p.id !== id).map((p) => <li key={p.id}><button type="button" className="bt-tile" aria-label={p.label} onClick={() => openPost(p.id)}><Slide id={p.slides[0]} paint={paint} tile /></button></li>)}</ul>
        </section>
      </div>
    </div>
  )
}
