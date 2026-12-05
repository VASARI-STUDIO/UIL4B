// The lock over a studio kit's thumbnail or tile. It shows only when its parent is `data-pro="true"` on a
// Free plan (home-kits.css). On a strip thumbnail it is the glyph alone, and "Pro" appears on hover or focus.
export default function KitLock() {
  return (
    <span className="kb-lk" aria-hidden="true">
      <span className="kb-chip">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" />
        </svg>
        <span className="kb-chip-t">Pro</span>
      </span>
    </span>
  )
}
