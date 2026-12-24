import { Link } from 'react-router-dom'

// The page's one main action on /mobile: a plain ink pill, a real <Link> so it
// stays middle-clickable. Its look and hover ring live in v3-marketing.css.
export function InkPill({ to, children, className = '', ...rest }) {
  return <Link className={`mk-pill ${className}`.trim()} to={to} {...rest}>{children}</Link>
}
