import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { categoryDestination } from '../../data/toolTree'

// The footer's links on a phone: four rows, each opening its own links, then a line of the
// ones people look for by name. Every destination the wide columns have is here.

const at = (list, ...paths) => list.filter(([to]) => paths.includes(to))
const not = (list, ...paths) => list.filter(([to]) => !paths.includes(to))

export default function FooterFold({ tools, learn, product, support, legal }) {
  // Each row opens by itself: closing another one would move the row under the thumb.
  const [open, setOpen] = useState([])
  const toggle = (name) => setOpen((was) => (was.includes(name) ? was.filter((n) => n !== name) : [...was, name]))
  const rows = [
    ['Tools', [['/tools', 'All tools'], ...tools.map(([id, label]) => [categoryDestination(id), label])]],
    ['Learn', not(learn, '/community')],
    ['Community', [...at(learn, '/community'), ...at(product, '/discover', '/roadmap'), ...at(support, '/feedback')]],
    ['Support', not(support, '/feedback')],
  ]
  return (
    <div className="sp-fold">
      {rows.map(([name, links]) => (
        <div key={name}>
          <h3>
            <button type="button" aria-expanded={open.includes(name)} aria-controls={open.includes(name) ? `sp-fold-${name}` : undefined} onClick={() => toggle(name)}>
              {name}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d={open.includes(name) ? 'M5 12h14' : 'M12 5v14M5 12h14'} />
              </svg>
            </button>
          </h3>
          {open.includes(name) && (
            <ul id={`sp-fold-${name}`}>
              {links.map(([to, label]) => <li key={to}><NavLink to={to}>{label}</NavLink></li>)}
            </ul>
          )}
        </div>
      ))}
      <ul className="sp-fold-line">
        {[...at(product, '/plans'), ...legal].map(([to, label]) => <li key={to}><NavLink to={to}>{label}</NavLink></li>)}
      </ul>
    </div>
  )
}
