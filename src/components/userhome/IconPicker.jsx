import { useEffect, useRef, useState } from 'react'
import Glyph from './Glyph'
import useProjectIcons from '../../hooks/useProjectIcons'
import { PROJECT_GLYPHS, projectIcon } from './workspace'

// The project's icon on its own page: press it to choose another. The choice is stored ON the project
// (`project.icon`), so it syncs with it. `paint` is the project's own ground and ink.
export default function IconPicker({ project, paint }) {
  const { pickIcon } = useProjectIcons()
  const [open, setOpen] = useState(false)
  const root = useRef(null)
  const trigger = useRef(null)
  const current = projectIcon(project.id, project.icon)

  const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }) }
  useEffect(() => {
    if (!open) return undefined
    root.current.querySelector('[aria-pressed=true], .uh-iconpick-btn')?.focus({ preventScroll: true })
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  return (
    <div
      ref={root}
      className="uh-iconpick"
      onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); close() } }}
      onBlur={(e) => { if (open && e.relatedTarget && !root.current.contains(e.relatedTarget)) setOpen(false) }}
    >
      <button ref={trigger} type="button" className="uh-iconpick-now" style={paint} aria-expanded={open} aria-label={`Change the icon for ${project.name}`} title="Change icon" onClick={() => setOpen((v) => !v)}>
        {current.image ? <img src={current.image} alt="" /> : <Glyph name={current.glyph} size={26} />}
      </button>
      {open && (
        <div className="uh-iconpick-pop" role="group" aria-label={`Icon for ${project.name}`}>
          {PROJECT_GLYPHS.map((g) => {
            const name = g.replace(/-/g, ' ')
            return (
              <button key={g} type="button" className="uh-iconpick-btn" aria-label={`Use the ${name} icon`} aria-pressed={current.glyph === g} title={name} onClick={() => { pickIcon(project.id, g); close() }}>
                <Glyph name={g} size={20} />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
