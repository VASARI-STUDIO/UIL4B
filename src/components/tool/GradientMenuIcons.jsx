/** The More menu's drawn icons; the site's set has no match for them. */
const PATHS = {
  presets: <><rect x="3.75" y="3.75" width="7" height="7" rx="1.2" /><rect x="13.25" y="3.75" width="7" height="7" rx="1.2" /><rect x="3.75" y="13.25" width="7" height="7" rx="1.2" /><rect x="13.25" y="13.25" width="7" height="7" rx="1.2" /></>,
  set: <><path d="M3.75 7.5h9M17.25 7.5h3M3.75 16.5h3M11.25 16.5h9" /><circle cx="15" cy="7.5" r="2.25" /><circle cx="9" cy="16.5" r="2.25" /></>,
  flip: <path d="m16.5 4.5 3 3-3 3M4.5 7.5h15M7.5 13.5l-3 3 3 3M19.5 16.5h-15" />,
  redo: <><path d="M15 14.25 20.25 9 15 3.75" /><path d="M20.25 9H9.75a6 6 0 0 0 0 12H15" /></>,
  code: <path d="m6 8.25-3.75 3.75L6 15.75M18 8.25l3.75 3.75L18 15.75M14.25 5.25l-4.5 13.5" />,
  handlesoff: <><path d="m8.4 15.6 7.2-7.2" /><circle cx="6.2" cy="17.8" r="3" /><circle cx="17.8" cy="6.2" r="3" /><path d="m5 5 14 14" /></>,
  handles: <><path d="m8.4 15.6 7.2-7.2" /><circle cx="6.2" cy="17.8" r="3" /><circle cx="17.8" cy="6.2" r="3" /></>,
  reset: <><path d="M7.5 9.75H3v-4.5" /><path d="M6.17 17.83a8.25 8.25 0 1 0 0-11.66L3 9.75" /></>,
  chat: <><path d="M20.25 5.25H3.75V21l3.6-3h12.9z" /><path d="M8.5 10.2h7M8.5 13.3h7" /></>,
}

export default function GradientMenuIcon({ name }) {
  return (
    <svg className="grd-menu-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}
