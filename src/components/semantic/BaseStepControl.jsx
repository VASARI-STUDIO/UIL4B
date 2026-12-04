import { ToolPills } from '../tool/ToolLayout'
import useMediaQuery from '../../hooks/useMediaQuery'
import Menu from './Menu'
import SemIcon from './SemIcon'
import { BASE_HINT } from './config'

const STEPS = [{ value: '400', label: '400' }, { value: '500', label: '500' }, { value: '600', label: '600' }]

// The one Base step for all four roles: a three-segment control. On a phone it is
// one "Base 500" button that opens the same three choices in a sheet.
export default function BaseStepControl({ value, onChange }) {
  const phone = useMediaQuery('(max-width: 767px)')
  const hint = <>{BASE_HINT} <code>--color-success</code>.</>
  if (phone) {
    return (
      <Menu
        label="Base step"
        groups={[{ items: STEPS.map((s) => ({ label: `Step ${s.label}`, pressed: s.value === value, onSelect: () => onChange(s.value) })) }]}
        note={hint}
        trigger={(p) => (
          <button type="button" className="stc-pill stc-base-btn" id="stc-base" aria-label={`Base step, ${value}`} {...p}>
            <span className="stc-pill-k">Base</span><span className="stc-pill-v">{value}</span>
            <SemIcon name="caret" size={14} className="stc-pill-caret" />
          </button>
        )}
      />
    )
  }
  return (
    <div className="stc-base" id="stc-base">
      <span className="stc-label" id="stc-base-label">Base step</span>
      <ToolPills labelledBy="stc-base-label" options={STEPS} value={value} onChange={onChange} />
      <p className="stc-hint">{hint}</p>
    </div>
  )
}
