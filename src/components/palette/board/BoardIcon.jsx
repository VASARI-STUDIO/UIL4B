import { PATHS } from './icons'

export default function BoardIcon({ name, size = 16 }) {
  // Path data is our own constant, never anything a person typed.
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PATHS[name] }} />
}
