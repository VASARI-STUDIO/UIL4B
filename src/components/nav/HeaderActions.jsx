// THE HEADER'S RIGHT SIDE: search, Export, then you, in that order.
//
// Only "you" (Log in or the avatar) has a shape and it is always last; the rest
// are words. PillNav owns the state and passes it in; this file owns the look,
// the Export popover and when the search button steps aside.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import usePopover from '../../hooks/usePopover'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'

const ICON = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

function SearchIcon() {
  return <svg className="pnav-act-ico" {...ICON}><circle cx="11" cy="11" r="7.25" /><path d="m20 20-3.65-3.65" /></svg>
}
function ExportIcon() {
  return <svg className="pnav-act-ico" {...ICON}><path d="M12 15V4" /><path d="m7.5 8.5 4.5-4.5 4.5 4.5" /><path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" /></svg>
}

// A page with its own search box marks it `data-page-search`. The header's
// button waits until that box has scrolled under the header; with no such box it
// always shows. A button that holds focus stays until focus leaves.
function usePageSearchInView(path, navRef) {
  const [covering, setCovering] = useState(false)
  useLayoutEffect(() => {
    let frame = 0
    const check = () => {
      frame = 0
      const box = [...document.querySelectorAll('[data-page-search]')].find((el) => el.getClientRects().length)
      const edge = navRef.current?.getBoundingClientRect().bottom || 0
      setCovering(!!box && box.getBoundingClientRect().bottom > edge)
    }
    const queue = () => { if (!frame) frame = requestAnimationFrame(check) }
    check()
    // Routes are lazy, so the box can arrive (or leave) after the header.
    const observer = new MutationObserver(queue)
    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('scroll', queue, { capture: true, passive: true })
    window.addEventListener('resize', queue)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener('scroll', queue, { capture: true })
      window.removeEventListener('resize', queue)
    }
  }, [path, navRef])
  return covering
}

export default function HeaderActions({
  path, navRef, menu, onToggleMenu, onCloseMenu,
  search, exporter, account, youRef, youPopRef,
}) {
  const covering = usePageSearchInView(path, navRef)
  const [searchFocused, setSearchFocused] = useState(false)
  const searchAway = covering && !searchFocused

  const exportOpen = menu === 'export' && !exporter.canExport
  const { triggerRef: exportRef, popRef: exportPopRef } = usePopover(exportOpen, onCloseMenu)

  // On a phone the header's popovers are sheets, and Back closes them.
  const phone = useMediaQuery('(max-width: 767px)')
  const closeToTrigger = () => {
    const trigger = (menu === 'export' ? exportRef : youRef).current
    onCloseMenu()
    trigger?.focus({ preventScroll: true })
  }
  useCloseOnBack(phone && (menu === 'export' || menu === 'account'), closeToTrigger)
  // Stands behind the sheet and closes it on the click, so a tap never reaches the page below.
  const scrim = (id) => phone && <div className="pnav-scrim" data-pop-scrim={id} aria-hidden="true" onClick={closeToTrigger} />

  // Work that arrives while the popover is open leaves nothing to explain. Focus that was
  // inside it goes to Export, which now works.
  const stale = menu === 'export' && exporter.canExport
  const close = useCallback(() => onCloseMenu(), [onCloseMenu])
  useEffect(() => {
    if (!stale) return
    if (!document.activeElement || document.activeElement === document.body) exportRef.current?.focus({ preventScroll: true })
    close()
  }, [stale, close, exportRef])
  const searchRef = useRef(null)
  // A photo that will not load gives way to the initials.
  const [brokenPhoto, setBrokenPhoto] = useState(null)

  return (
    <div className="pnav-actions" aria-busy={account.pending || undefined}>
      <button
        type="button"
        ref={searchRef}
        className={'pnav-act pnav-find' + (searchAway ? ' is-away' : '')}
        aria-haspopup="dialog"
        aria-expanded={search.open}
        aria-label="Search tools and guides"
        aria-keyshortcuts={search.shortcut === 'Ctrl K' ? 'Control+K' : 'Meta+K'}
        title={`Search (${search.shortcut})`}
        onClick={search.onOpen}
        onFocus={() => setSearchFocused(true)}
        onBlur={() => setSearchFocused(false)}
      >
        <SearchIcon />
        <span className="pnav-find-text">Search</span>
      </button>

      {exporter.show && (
        <div className="pnav-pop-wrap pnav-export-wrap">
          <button
            type="button"
            ref={exportRef}
            className={'pnav-act pnav-export' + (exporter.canExport ? ' is-live' : '')}
            aria-haspopup="dialog"
            aria-expanded={exporter.canExport ? exporter.dialogOpen : exportOpen}
            aria-controls={exportOpen ? 'pnav-export-pop' : undefined}
            onClick={exporter.canExport ? exporter.onExport : () => onToggleMenu('export')}
          >
            <ExportIcon />
            <span className="pnav-act-label">Export</span>
          </button>
          {exportOpen && scrim('pnav-export-pop')}
          {exportOpen && (
            <div className="pop pnav-pop pnav-pop--export" ref={exportPopRef} id="pnav-export-pop" role="group" aria-label="Export" tabIndex={-1}>
              <p className="pnav-pop-note"><b>Nothing to export here yet</b>{exporter.hint}</p>
              <Link className="pnav-pop-item" to="/create/palette" onClick={onCloseMenu}><span>Open Palette</span></Link>
              {path !== '/projects' && <Link className="pnav-pop-item" to="/projects" onClick={onCloseMenu}><span>Go to your dashboard</span></Link>}
            </div>
          )}
        </div>
      )}

      {account.pending ? (
        <div className="pnav-pop-wrap pnav-you-wrap">
          <span className="pnav-avatar-slot" aria-hidden="true" />
        </div>
      ) : account.signedIn ? (
        <div className="pnav-pop-wrap pnav-you-wrap">
          <button
            type="button"
            className={'pnav-act pnav-you pnav-avatar-btn' + (account.current ? ' is-active' : '')}
            ref={youRef}
            aria-expanded={menu === 'account'}
            aria-controls={menu === 'account' ? 'pnav-account-pop' : undefined}
            aria-label="Account and settings"
            aria-current={account.current ? 'page' : undefined}
            onClick={() => onToggleMenu('account')}
          >
            {account.avatarUrl && account.avatarUrl !== brokenPhoto ? (
              <img className="pnav-avatar" src={account.avatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setBrokenPhoto(account.avatarUrl)} />
            ) : (
              <span className="pnav-avatar" aria-hidden="true">{account.initials}</span>
            )}
          </button>
          {menu === 'account' && scrim('pnav-account-pop')}
          {menu === 'account' && (
            <div
              className="pop pnav-pop pnav-pop--account"
              ref={youPopRef}
              id="pnav-account-pop"
              role="group"
              aria-label="Account and settings"
              tabIndex={-1}
            >
              {account.menu}
            </div>
          )}
        </div>
      ) : (
        // Signed out, one click opens the sign-in dialog.
        <div className="pnav-pop-wrap pnav-you-wrap">
          <button
            type="button"
            className="pnav-act pnav-you pnav-loginpill"
            ref={youRef}
            aria-haspopup="dialog"
            onClick={account.onLogin}
            {...account.gate}
          >
            Log in
          </button>
          {account.offlineNote}
        </div>
      )}
    </div>
  )
}
