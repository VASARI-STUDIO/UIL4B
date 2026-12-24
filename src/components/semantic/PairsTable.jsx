import { useState } from 'react'
import SemIcon, { ROLE_GLYPH } from './SemIcon'
import { rr, STATE_META } from './config'
import { needsFix } from '../../utils/semanticRoleModel'
import { textColorForBg } from '../../utils/colors'
import useMediaQuery from '../../hooks/useMediaQuery'

// The contrast pairs table: every measured pair of every role, light and dark side
// by side. A real <table>: 20 pair rows (4 roles x 5 pairs), each role led by a group
// row. The stage's mode only emphasises its own column; both always show. On a phone
// each role is an accordion: the same markup, laid out as stacked rows by the stylesheet.

const RANK = { pass: 0, large: 1, fail: 2 }
const WORD = { pass: 'Pass AA', large: 'Pass large only', fail: 'Fail' }
const ICON = { pass: 'check', large: 'warn', fail: 'x' }
const MODES = ['light', 'dark']
const cap = (m) => m[0].toUpperCase() + m.slice(1)

// Where the pair is read, for the reason line.
const ON = { 'text-page': 'the page', 'text-wash': 'the wash', 'icon-page': 'the page', 'focus-ring': 'the page' }

// One result for a row across both modes: the worse one, named when the modes differ.
function resultOf(lp, dp) {
  if (lp.result === dp.result) return { key: lp.result, word: WORD[lp.result] }
  const worstDark = RANK[dp.result] > RANK[lp.result]
  const key = worstDark ? dp.result : lp.result
  return { key, word: `${WORD[key]} in ${worstDark ? 'dark' : 'light'}` }
}

// The reason a row is to fix. A fail says no step of the ramp gets there; a large-only
// text pair says what it does reach and what body text needs.
function reasonOf(p, failMode, large = false) {
  const where = failMode === 'both' ? 'In light and dark' : `In ${failMode}`
  if (large) return `${where}, this passes only for large text (18.66px bold or 24px). Body text needs ${p.needs}:1.`
  return p.id === 'label-fill'
    ? `${where}, the label cannot reach ${p.needs}:1 on this fill.`
    : `${where}, no step of this ramp reaches ${p.needs}:1 on ${ON[p.id]}.`
}

// Each sample shows what the pair is for: words, an icon in its border, or a focus ring.
function Sample({ p, role }) {
  const icon = p.id === 'icon-page'
  const ring = p.id === 'focus-ring'
  return <span className={`stc-pt-aa${icon ? ' is-icon' : ring ? ' is-ring' : ''}`} style={{ color: p.fg, background: p.bg }} aria-hidden="true" data-colour-sample>
    {icon ? <SemIcon name={ROLE_GLYPH[role]} size={16} /> : ring ? <i /> : 'Aa'}
  </span>
}

// One sentence for the whole table, so a cell only speaks up when it needs fixing.
function verdictOf(light, dark) {
  const all = [...light, ...dark].flatMap((r) => r.pairs || [])
  const bad = all.filter(needsFix).length
  return bad ? `${bad} of ${all.length} pairs ${bad === 1 ? 'needs' : 'need'} fixing.` : `All ${all.length} pairs pass AA.`
}

function Ratio({ p, mode, role }) {
  return (
    <>
      <Sample p={p} role={role} />
      <span className="stc-pt-num" aria-hidden="true">{rr(p.ratio)}</span>
      <span className="stc-sr">{cap(mode)} {rr(p.ratio)}</span>
    </>
  )
}

export default function PairsTable({ light, dark, mode, baseOf, phone }) {
  const [open, setOpen] = useState({})
  const wide = useMediaQuery('(min-width: 1000px)')
  const by = { light, dark }
  const verdict = <p className="sc-pair-verdict">{verdictOf(light, dark)}</p>
  // On a wide window the reasons sit in one line per pair above the table, with one button a role.
  const fixes = !wide ? [] : light.map((r, ri) => ({
    role: r.role,
    reasons: (r.pairs || []).flatMap((lp, i) => {
      const dp = dark[ri].pairs[i]
      if (!needsFix(lp) && !needsFix(dp)) return []
      const { key } = resultOf(lp, dp)
      const inLight = lp.result === key
      const failMode = inLight && dp.result === key ? 'both' : inLight ? 'light' : 'dark'
      return [{ id: lp.id, label: lp.label, text: reasonOf(inLight ? lp : dp, failMode, key === 'large') }]
    }),
  })).filter((r) => r.reasons.length)
  if (wide) return <section className="stc-pairs sc-wide-pairs" aria-label="Contrast pairs">
    {verdict}
    {fixes.length > 0 && <ul className="sc-pair-fixes">{fixes.map(({ role, reasons }) => <li key={role}>
      <span className="stc-pt-dot" style={{ background: baseOf(role) }} aria-hidden="true" />
      <div><b>{STATE_META[role].label}</b>{reasons.map((x) => <p key={x.id}>{x.label}. {x.text}</p>)}</div>
      <button type="button" className="stc-pt-hue" aria-label={`Choose a hue for ${STATE_META[role].label}`} onClick={() => window.dispatchEvent(new CustomEvent('stc:focus-role', { detail: role }))}>Choose a hue</button>
    </li>)}</ul>}
    <table className="sc-pair-grid">
      <caption className="stc-sr">Contrast pairs for the four roles, light and dark</caption>
      <thead><tr><th rowSpan={2} scope="col">Role and pair</th>{light.map((r) => <th key={r.role} colSpan={2} scope="colgroup" style={{ background: baseOf(r.role), color: textColorForBg(baseOf(r.role)) }}>{STATE_META[r.role].label}</th>)}</tr>
        <tr>{light.flatMap((r) => MODES.map((m) => <th key={`${r.role}-${m}`} scope="col">{cap(m)}</th>))}</tr></thead>
      <tbody>{(light[0]?.pairs || []).map((row, i) => <tr key={row.id}>
        <th scope="row">{row.label}<small>Needs {row.needs}:1</small></th>
        {light.flatMap((r, ri) => MODES.map((m) => {
          const p = by[m][ri].pairs[i]
          if (!p) return <td key={`${r.role}-${m}`}>Could not measure this ramp. Check the hex.</td>
          return <td key={`${r.role}-${m}`} data-pair={`${r.role}-${row.id}`} data-result={p.result}>
            <Sample p={p} role={r.role} /><span className="sc-pair-ratio">{rr(p.ratio)}</span>
            <span className={needsFix(p) ? `sc-pair-result is-${p.result}` : 'stc-sr'}>{needsFix(p) && <SemIcon name={ICON[p.result]} size={12} />}{WORD[p.result]}</span>
          </td>
        }))}
      </tr>)}</tbody>
    </table>
  </section>
  return (
    <section className="stc-pairs" aria-label="Contrast pairs">
      {verdict}
      <table className="stc-pt" data-mode={mode}>
        <caption className="stc-sr">Contrast pairs for the four roles, light and dark</caption>
        <thead>
          <tr>
            <th scope="col">Role and pair</th>
            <th scope="col" className={mode === 'light' ? 'is-now' : undefined}>Light</th>
            <th scope="col" className={mode === 'dark' ? 'is-now' : undefined}>Dark</th>
            <th scope="col">Needs</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        {light.map((lr, ri) => {
          const dr = dark[ri]
          const role = lr.role
          const meta = STATE_META[role]
          const rows = lr.measurable ? lr.pairs.map((lp, i) => ({ lp, dp: dr.pairs[i] })) : []
          const fixes = rows.filter(({ lp, dp }) => needsFix(lp) || needsFix(dp)).length
          const status = !lr.measurable ? 'Check the hex' : fixes ? `${fixes} to fix` : 'All pass'
          const bad = !lr.measurable || fixes > 0
          const isOpen = open[role] ?? (fixes > 0 || ri === 0)
          const id = `stc-pt-${role}`
          const head = (
            <>
              <span className="stc-pt-dot" style={{ background: baseOf(role) }} aria-hidden="true" />
              <span className="stc-pt-role">{meta.label}</span>
              <span className={bad ? 'stc-status is-fail' : 'stc-status is-pass'}>
                {bad && <SemIcon name="x" size={12} stroke={2.25} />}{status}
              </span>
              {phone && <SemIcon name="caret" size={18} className="stc-pt-caret" />}
            </>
          )
          return (
            <tbody key={role} id={id} data-role={role} data-open={isOpen ? '' : undefined}>
              <tr className="stc-pt-group">
                <th scope="rowgroup" colSpan={5}>
                  {phone
                    ? <button type="button" className="stc-pt-toggle" aria-expanded={isOpen} aria-controls={rows.length ? rows.map(({ lp }) => `${id}-${lp.id}`).join(' ') : undefined} onClick={() => setOpen((o) => ({ ...o, [role]: !isOpen }))}>{head}</button>
                    : <div className="stc-pt-toggle">{head}</div>}
                </th>
              </tr>
              {!lr.measurable && (
                <tr data-unmeasured><td colSpan={5}><p className="stc-note" role="status">Could not measure this ramp. Check the hex.</p></td></tr>
              )}
              {rows.map(({ lp, dp }, i) => {
                const res = resultOf(lp, dp)
                // The mode (or both) that has the row's result: the one the reason is about.
                const hit = (p) => p.result === res.key
                const failMode = hit(lp) && hit(dp) ? 'both' : hit(lp) ? 'light' : 'dark'
                const fix = needsFix(lp) || needsFix(dp)
                return (
                  <tr key={lp.id} id={`${id}-${lp.id}`} data-pair={`${role}-${lp.id}`} data-result={res.key}>
                    <th scope="row" className="stc-pt-pair" data-label="">
                      <span className="stc-pt-name">{lp.label}</span>
                      {fix && (
                        <span className="stc-pt-fix">
                          <span className={`stc-pt-reason${res.key === 'large' ? ' is-large' : ''}`}>{reasonOf(hit(lp) ? lp : dp, failMode, res.key === 'large')}</span>
                          <button type="button" className="stc-pt-hue" aria-label={`Choose a hue for ${meta.label}`}
                            onClick={() => window.dispatchEvent(new CustomEvent('stc:focus-role', { detail: role }))}>Choose a hue</button>
                        </span>
                      )}
                    </th>
                    {MODES.map((m) => (
                      <td key={m} className={`stc-pt-ratio${mode === m ? ' is-now' : ''}`} data-label={cap(m)} data-mode={m}>
                        <Ratio p={by[m][ri].pairs[i]} mode={m} role={role} />
                      </td>
                    ))}
                    <td className="stc-pt-needs" data-label="Needs">{lp.needs}:1</td>
                    <td className={`stc-pt-res is-${res.key}`} data-label="Result">
                      {fix ? <><SemIcon name={ICON[res.key]} size={14} stroke={2.25} />{res.word}</> : <span className="stc-sr">{res.word}</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          )
        })}
      </table>
    </section>
  )
}
