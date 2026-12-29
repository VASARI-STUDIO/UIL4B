const PATHS = {
  pin: <><path d="M9 3.5h6l-1 6.5 3.5 3.5h-11L10 10z" /><path d="M12 13.5V21" /></>,
  search: <><circle cx="11" cy="11" r="7.25" /><path d="m20 20-3.65-3.65" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  down: <path d="m6 9 6 6 6-6" />,
  back: <path d="m15 6-6 6 6 6" />,
  dots: <><circle cx="5.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="18.5" cy="12" r="1.8" /></>,
}

export function Icon({ name, className }) {
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>
}
