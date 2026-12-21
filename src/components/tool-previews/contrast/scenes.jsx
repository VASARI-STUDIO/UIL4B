// The Contrast preview's two scenes: a UI L4B Learn article (Text) and the Brand kits "New kit"
// form (Form). The content column is painted in the user's pair, edge to edge; the chrome around
// it (top bar, side column, notes gutter) is UI L4B's own light or dark tokens, or the user's
// palette when "On your palette" is on. The pair itself is never changed by the scene theme.
//
// A scene is a picture: no focusable elements. `data-role` marks what a legend chip traces. Every
// number and verdict comes from checks.js, worked out from the one ratio the page passes in.
import ToolIcon from '../../tool/ToolIcon'
import { STATUS } from '../palette/tokens.js'
import {
  TEXT_ROWS, TEXT_NEEDS, LARGE_NEEDS, textResult, partResult,
} from './checks.js'
import '../../../styles/tool-previews/contrast-scenes.css'

const CHROME = {
  light: { bg: '#FAFAF7', ink: '#18181B', dim: '#52525B', line: '#DEDED8', sel: '#ECECE6', ...STATUS.light },
  dark: { bg: '#131315', ink: '#F2F1EC', dim: '#A1A1AA', line: '#303034', sel: '#222226', ...STATUS.dark },
}

/** The chrome colours for a theme; a palette role set (tokens.js) replaces UI L4B's own. */
export function chromeFor(theme, roles) {
  if (!roles) return CHROME[theme === 'dark' ? 'dark' : 'light']
  return { bg: roles.bg, ink: roles.text, dim: roles.muted, line: roles.line, sel: roles.tint, ok: roles.ok, err: roles.err }
}

// `brand` is optional: { name, crumb, side, current }. Left out, the scenes read as UI L4B, as the page shows them.
function Root({ name, fg, bg, chrome, phone, theme, className, brand, children }) {
  const style = {
    '--cs-fg': fg, '--cs-bg': bg,
    '--cs-c-bg': chrome.bg, '--cs-c-ink': chrome.ink, '--cs-c-dim': chrome.dim,
    '--cs-c-line': chrome.line, '--cs-c-sel': chrome.sel, '--cs-c-ok': chrome.ok, '--cs-c-err': chrome.err,
  }
  return (
    <div
      className={`cs ${className}${phone ? ' cs--phone' : ''}`}
      style={style}
      role="img"
      aria-label={`${name} preview in your colours, ${theme} theme`}
    >
      <header className="cs-top">
        <b className="cs-wm">{brand?.name ?? 'UI L4B'}</b>
        <span className="cs-top-l">{brand?.crumb ?? (className === 'cs-text' ? 'Learn' : 'Brand kits')}</span>
        {phone && (
          <svg className="cs-menu" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
            <path d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
          </svg>
        )}
      </header>
      {children}
    </div>
  )
}

/** A result in a note: words and an icon, never colour alone. */
function Verdict({ r }) {
  return (
    <span className={`cs-res ${r.pass ? 'is-ok' : 'is-err'}`}>
      <ToolIcon name={r.pass ? 'check' : 'warning'} size={16} />{r.result}
    </span>
  )
}

function Note({ results }) {
  return (
    <div className="cs-note">
      {results.map((r) => (
        <p key={r.need} className="cs-n">
          <span>{r.need}</span>
          <Verdict r={r} />
        </p>
      ))}
    </div>
  )
}

/** On a phone the note is one line above the block. */
function Tag({ results }) {
  return (
    <p className="cs-tag">
      {results.map((r) => (
        <span key={r.need} className={r.pass ? 'is-ok' : 'is-err'}>
          <ToolIcon name={r.pass ? 'check' : 'warning'} size={16} />{r.need}. {r.pass ? 'Passes' : 'Fails'}
        </span>
      ))}
    </p>
  )
}

const SIDE_TEXT = ['Thresholds', 'Large text', 'The formula', "A field's edge"]
const SIDE_FORM = ['Dashboard', 'Tools', 'Brand kits', 'Discover', 'Settings']

function Side({ items, current }) {
  return (
    <nav className="cs-side" aria-hidden="true">
      {items.map((s) => <span key={s} className={s === current ? 'is-cur' : undefined}>{s}</span>)}
    </nav>
  )
}

// Real copy from the Learn colour contrast article.
const COPY = {
  large: 'Body text needs 4.5:1. Large text needs 3:1.',
  body: 'WCAG measures contrast as a ratio between how light two colours are. Which number applies depends on the size and weight of the text, not on what the text is for.',
  bold: 'WCAG is written in points, and the web uses CSS pixels. 18pt is about 24px and 14pt is about 18.66px (14 × 4/3), so the 3:1 allowance starts at 24px, or at 18.66px when the text is bold.',
  rest: 'Everything else needs 4.5:1.',
}

export function TextScene({ fg, bg, ratio, theme, check, phone, chrome, brand }) {
  const blocks = [
    { row: TEXT_ROWS[0], el: 'div', copy: COPY.large },
    { row: TEXT_ROWS[1], el: 'p', copy: COPY.body },
    { row: TEXT_ROWS[2], el: 'p', copy: COPY.bold },
    { row: TEXT_ROWS[1], el: 'p', copy: COPY.rest, same: true },
  ]
  return (
    <Root name="Text sizes" className="cs-text" {...{ fg, bg, chrome, phone, theme, brand }}>
      <div className="cs-body">
        {!phone && <Side items={brand?.side ?? SIDE_TEXT} current={brand?.current ?? 'Thresholds'} />}
        <div className="cs-col">
          {blocks.map(({ row, el: El, copy, same }, i) => {
            const res = textResult(row, ratio)
            return (
              <div className="cs-row" key={i}>
                {phone && check && !same && <Tag results={[res]} />}
                <div className="cs-cell">
                  <El className={`cs-t cs-t--${row.key}`} data-role={row.key} data-fail={check && !res.pass ? 'on' : undefined}>{copy}</El>
                </div>
                {!phone && <div className="cs-gutter">{check && !same && <Note results={[res]} />}</div>}
              </div>
            )
          })}
          <div className="cs-fill"><span /><span /></div>
        </div>
      </div>
    </Root>
  )
}

export function FormScene({ fg, bg, ratio, theme, check, phone, chrome, brand }) {
  const heading = partResult('Heading', LARGE_NEEDS, ratio, false)
  const text = partResult('Text', TEXT_NEEDS, ratio)
  const edge = partResult('Edge and ring', LARGE_NEEDS, ratio)
  const label = partResult('Button labels', TEXT_NEEDS, ratio)
  const outline = partResult('Cancel edge', LARGE_NEEDS, ratio, false)
  const rows = [
    { key: 'h', notes: [heading] },
    { key: 'a', notes: [text, edge] },
    { key: 'b', notes: [edge] },
    { key: 'c', notes: [label, outline] },
  ]
  const note = (key) => {
    const r = rows.find((x) => x.key === key)
    if (!check) return null
    return phone ? <Tag results={r.notes} /> : <Note results={r.notes} />
  }
  const row = (key, children) => (
    <div className="cs-row">
      {phone && note(key)}
      <div className="cs-cell" data-fail={check && rows.find((x) => x.key === key).notes.some((n) => !n.pass) ? 'on' : undefined}>{children}</div>
      {!phone && <div className="cs-gutter">{note(key)}</div>}
    </div>
  )
  return (
    <Root name="Form" className="cs-form" {...{ fg, bg, chrome, phone, theme, brand }}>
      <div className="cs-body">
        {!phone && <Side items={brand?.side ?? SIDE_FORM} current={brand?.current ?? 'Brand kits'} />}
        <div className="cs-col">
          {row('h', <div className="cs-h2 cs-h" data-role="text">New kit</div>)}
          {row('a', (
            <div className="cs-field">
              <span className="cs-lab" data-role="text">Kit name</span>
              <span className="cs-in is-focus" data-role="text edge">Fieldwork</span>
              <span className="cs-hint" data-role="text">Shown on the cover of the exported book.</span>
            </div>
          ))}
          {row('b', (
            <div className="cs-field">
              <span className="cs-lab" data-role="text">Copy from</span>
              <span className="cs-in" data-role="text edge">Toolbook</span>
            </div>
          ))}
          {row('c', (
            <div className="cs-btns">
              <span className="cs-btn cs-btn--out" data-role="text edge">Cancel</span>
              <span className="cs-btn cs-btn--fill" data-role="text">Create kit</span>
            </div>
          ))}
          <div className="cs-fill"><span /><span /></div>
        </div>
      </div>
    </Root>
  )
}

export const CONTRAST_SCENES = [
  { id: 'text', name: 'Text', hint: 'Sizes' },
  { id: 'form', name: 'Form', hint: 'UI parts' },
]
