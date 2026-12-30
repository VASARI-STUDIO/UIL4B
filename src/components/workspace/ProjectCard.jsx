import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Cover from './Cover'
import { coverView } from './coverArt'
import { Icon } from './icons'
import useMediaQuery from './useMedia'
import { ago } from './when'

// Rename in place. Whatever was typed is saved on Enter, on leaving the box, on leaving the page
// and when the box goes away for any other reason. Only Escape throws it away.
function RenameForm({ project, onTyping, onDone }) {
  const [value, setValue] = useState(project.name || '')
  const touch = useMediaQuery('(pointer: coarse)')
  const input = useRef(null)
  const live = useRef({ value: project.name || '', done: false })
  const original = useRef(project.name || '')
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })

  const finish = (how) => {
    if (live.current.done) return
    live.current.done = true
    // A box nobody typed in saves nothing: the name may have changed on another device while it was open.
    const typed = live.current.value
    done.current(how === 'cancel' || typed === original.current ? null : typed, how)
  }
  const finishRef = useRef(finish)
  useEffect(() => { finishRef.current = finish })

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
    input.current?.select()
    // On a phone the bar and the keyboard cover the bottom of the screen, so the box goes to the middle.
    // On a computer the page moves only when the box is off the screen. Both wait until closing the menu's
    // Back step has put the old scroll position back.
    const block = window.matchMedia('(max-width: 767px)').matches ? 'center' : 'nearest'
    const settle = setTimeout(() => input.current?.form.scrollIntoView({ block }), 120)
    const leave = () => finishRef.current('leave')
    window.addEventListener('pagehide', leave)
    const state = live.current
    const before = original.current
    return () => {
      clearTimeout(settle)
      window.removeEventListener('pagehide', leave)
      const { value: typed, done: finished } = state
      if (!finished && typed !== before) done.current(typed, 'gone')
    }
  }, [])

  return (
    <form className="ws-ren" onSubmit={(e) => { e.preventDefault(); finish('enter') }}>
      <label className="ws-sr" htmlFor="ws-rename">Project name</label>
      <input
        ref={input}
        id="ws-rename"
        maxLength={80}
        autoComplete="off"
        value={value}
        onChange={(e) => { live.current.value = e.target.value; setValue(e.target.value); onTyping(e.target.value) }}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); finish('cancel') } }}
        onBlur={() => finish('blur')}
      />
      {touch ? (
        <div className="ws-ren-row">
          <small>Tap away to save.</small>
          {/* Keeps focus in the box, so leaving it doesn't save before Cancel is heard. */}
          <button type="button" className="ws-txt" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => finish('cancel')}>Cancel</button>
        </div>
      ) : <small>Press Enter to save. Leaving the box saves too.</small>}
    </form>
  )
}

export default function ProjectCard({ project, editing, menuOpen, onMenu, onRenamed }) {
  const [typing, setTyping] = useState(null)
  const href = `/projects/${encodeURIComponent(project.id)}`
  const view = coverView(editing && typing !== null ? { ...project, name: typing } : project)
  const name = project.name || 'Untitled project'
  const edited = ago(project.updatedAt)

  if (editing) {
    return (
      <li className="ws-cover" data-project={project.id}>
        <Cover view={view} />
        <RenameForm project={project} onTyping={setTyping} onDone={(value, how) => { setTyping(null); onRenamed(project, value, how) }} />
      </li>
    )
  }
  return (
    <li className="ws-cover" data-project={project.id}>
      <Link to={href} title={name.length > 28 ? name : undefined} aria-label={`${name}${edited ? `, edited ${edited}` : ''}`}>
        <Cover view={view} />
        <span className="ws-cap"><small>{edited && <><span className="ws-ed">Edited </span><span className="ws-when">{edited}</span></>}</small></span>
      </Link>
      <button type="button" className="ws-more" aria-haspopup="menu" aria-expanded={menuOpen} aria-label={`More for ${name}`} onClick={(e) => onMenu(project, e.currentTarget)}>
        <Icon name="dots" />
      </button>
    </li>
  )
}
