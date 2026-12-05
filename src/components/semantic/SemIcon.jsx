// The small glyphs this page draws: the four role icons (each differs in shape, so
// meaning never rests on colour) and the controls. One 24-unit box, stroke in
// currentColor, the same style as ToolIcon.
const G = {
  check: <path d="m5.25 12.75 4.5 4.5 9-10.5" />,
  x: <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>,
  ok: <><circle cx="12" cy="12" r="9" /><path d="m8.25 12.75 2.25 2.25 5.25-5.25" /></>,
  err: <><circle cx="12" cy="12" r="9" /><path d="m15 9-6 6" /><path d="m15 15-6-6" /></>,
  warn: <><path d="M12 3.75 21.25 20H2.75z" /><path d="M12 10v4.5" /><circle cx="12" cy="17.25" r=".4" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5.25" /><circle cx="12" cy="7.9" r=".4" /></>,
  dots: <><circle cx="5.25" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="18.75" cy="12" r="1.1" fill="currentColor" stroke="none" /></>,
  caret: <path d="m19.5 8.25-7.5 7.5-7.5-7.5" />,
  copy: <><rect x="8.25" y="8.25" width="12" height="12" rx="1.5" /><path d="M15.75 8.25v-3a1.5 1.5 0 0 0-1.5-1.5h-9a1.5 1.5 0 0 0-1.5 1.5v9a1.5 1.5 0 0 0 1.5 1.5h3" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>,
  moon: <path d="M20.25 14.25A8.25 8.25 0 0 1 9.75 3.75a8.25 8.25 0 1 0 10.5 10.5z" />,
}
export const ROLE_GLYPH = { success: 'ok', warning: 'warn', error: 'err', info: 'info' }

export default function SemIcon({ name, size = 16, stroke = 1.75, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {G[name]}
    </svg>
  )
}
