// The few 16px line icons the gradient page uses. They take colour and stroke
// from `svg.gu-i` in gradient-use.css.

const PATHS = {
  lock: <><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" /></>,
  unlock: <><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5.2a2.5 2.5 0 0 1 4.8-1" /></>,
  x: <path d="m4 4 8 8M12 4l-8 8" />,
  down: <path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10" />,
  shuffle: <path d="M2.5 4.5h2c3 0 4 7 7 7h2M13.5 11.5l-1.8-1.8m1.8 1.8-1.8 1.8M2.5 11.5h2c1 0 1.7-.8 2.3-1.8M9.2 6.3c.6-.9 1.4-1.8 2.5-1.8h1.8M13.5 4.5l-1.8-1.8m1.8 1.8-1.8 1.8" />,
  undo: <path d="M5.5 3 2.5 6l3 3M2.5 6h6a4 4 0 0 1 0 8H6" />,
  redo: <path d="m10.5 3 3 3-3 3M13.5 6h-6a4 4 0 0 0 0 8H10" />,
  caret: <path d="m4.5 6.5 3.5 3.5 3.5-3.5" />,
  back: <path d="M13 8H3.5M7.5 4l-4 4 4 4" />,
  chev: <path d="m6 3.5 4.5 4.5L6 12.5" />,
  sliders: <><path d="M2.5 5h5.5M11.5 5h2M2.5 11h2M8 11h5.5" /><circle cx="9.7" cy="5" r="1.7" /><circle cx="6.2" cy="11" r="1.7" /></>,
  check: <path d="m3.5 8.5 3 3 6-7" />,
  copy: <><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" /></>,
  feedback: <path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" />,
  more: <><circle cx="3.5" cy="8" r=".6" /><circle cx="8" cy="8" r=".6" /><circle cx="12.5" cy="8" r=".6" /></>,
}

export function Icon({ name, className = '' }) {
  return <svg className={`gu-i${className ? ` ${className}` : ''}`} viewBox="0 0 16 16" aria-hidden="true">{PATHS[name]}</svg>
}
